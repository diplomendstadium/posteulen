#!/usr/bin/env bash
# Läuft als root in der Test-VM (aufgerufen von run-vm-tests.sh).
# $1 = Basisversion, $2 = Tag der vorigen Stufe (leer = keiner).
set -euo pipefail
base=$1
previous=${2:-}
# v3.3.1: „umzug“ = am Ende das Paket für den Umzug auf arm64 ablegen (vm-arm64.sh).
export_kit=${3:-}
v1="v$base-vmtest.1" v2="v$base-vmtest.2" v3="v$base-vmtest.3" v4="v$base-vmtest.4"
# Unsigniert bzw. ein signiertes Tag unter fremdem Namen (v0.6.1: beides muss scheitern).
unsigned="v$base-vmtest.0" renamed="v$base-vmtest.00"
DOMAIN=posteulen.test
pass=0 failed=0
check() {
  local name=$1
  shift
  if "$@"; then printf '\e[32m✔\e[0m %s\n' "$name"; pass=$((pass + 1)); else printf '\e[31m✘\e[0m %s\n' "$name"; failed=$((failed + 1)); fi
}
api_version() {
  curl -s --insecure --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/api/health" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p'
}
# Fehlt eine Programmdatei (offene Seite von vor einem Update), antwortet Caddy mit 404 und
# „no-store“ – nie mit der Startseite, die der Browser sonst ein Jahr lang behielte (SPEC 6).
built_files() {
  local host file gone built
  for host in "$DOMAIN" "admin.$DOMAIN" "bots.$DOMAIN"; do
    file=$(curl -s --insecure --resolve "$host:443:127.0.0.1" "https://$host/" | grep -o '/assets/[^"]*\.js' | head -n 1)
    [[ -n $file ]] || return 1
    built=$(curl -s -D - -o /dev/null --insecure --resolve "$host:443:127.0.0.1" "https://$host$file" | tr -d '\r')
    gone=$(curl -s -i --insecure --resolve "$host:443:127.0.0.1" "https://$host/assets/fehlt-1234.js" | tr -d '\r')
    if ! { head -n 1 <<<"$built" | grep -q ' 200' && grep -qi '^cache-control:.*immutable' <<<"$built" &&
      head -n 1 <<<"$gone" | grep -q ' 404' && grep -qix 'cache-control: no-store' <<<"$gone" &&
      grep -qi '^x-content-type-options: nosniff' <<<"$gone" && ! grep -qi '<html' <<<"$gone"; }; then
      printf '%s\n%s\n%s\n' "$host" "$built" "$gone"
      return 1
    fi
  done
}
sql() {
  runuser -u posteulen -- node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/var/lib/posteulen/posteulen.sqlite');const r=d.prepare(process.argv[1]).all();console.log(JSON.stringify(r))" "$1"
}
# v3.3.5: die Datenbank der Verwaltung – als ihr Benutzer.
panel_sql() {
  runuser -u posteulen-panel -- node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/var/lib/posteulen-panel/panel.sqlite');const r=d.prepare(process.argv[1]).all();console.log(JSON.stringify(r))" "$1"
}
# Wie ein Klick im Adminpanel: einen Schalter der Verwaltung schreiben (Datei im eigenen Verzeichnis).
panel_file() { printf '%s\n' "$2" | runuser -u posteulen-panel -- tee "/var/lib/posteulen-panel/$1" >/dev/null; }
fingerprint() { sha256sum /etc/posteulen/secrets.json /etc/posteulen/backup.pub | sha256sum | cut -d' ' -f1; }
has_marker() { [[ $(sql "SELECT value FROM settings WHERE key = 'vmtest-marker'") == *bleibt* ]]; }
no_broken_table() { [[ $(sql "SELECT name FROM sqlite_master WHERE name = 'vmtest_broken'") == '[]' ]]; }
# v1.2.1: ein Lauf von posteulen-stats.service hängt eine Zeile mit fünf Zahlen an.
stats_written() {
  systemctl start posteulen-stats.service &&
    [[ $(stat -c %U /var/lib/posteulen/server-load) == posteulen ]] &&
    grep -Eq '^[0-9]+ [0-9]+ [0-9]+ [0-9]+ [0-9]+$' /var/lib/posteulen/server-load
}
# v1.4.3: „Server der Instanz“ – stündliche Prüfung, Blocklisten, nächtliche Updates (SPEC 13 Punkt 13, 16.3).
# v3.2.0 (Audit S-06): die Ergebnisse der Root-Helfer gehören root, der Dienst darf nur lesen.
server_info_written() {
  local file=/var/lib/posteulen-status/server-info
  systemctl start posteulen-check.service &&
    [[ $(stat -c '%U:%G %a' "$file") == 'root:posteulen 640' ]] &&
    [[ $(stat -c '%U:%G %a' /var/lib/posteulen-status) == 'root:posteulen 750' ]] &&
    ! runuser -u posteulen -- sh -c ': >>/var/lib/posteulen-status/server-info' 2>/dev/null &&
    runuser -u posteulen -- cat "$file" >/dev/null &&
    grep -Eq '^boot_at=[0-9]+$' "$file" && grep -Eq '^apt_ok=[01]$' "$file" &&
    grep -Eq '^posteulen_latest=v[0-9]' "$file"
}
blocklists_written() {
  local file=/var/lib/posteulen-status/blocklists
  systemctl start posteulen-blocklists.service &&
    grep -Eq '^checked_at=[0-9]+$' "$file" &&
    grep -Eq "^result dbl.spamhaus.org $DOMAIN (clean|listed|unknown)$" "$file" &&
    grep -Eq "^result stevenblack [a-z.]+ (clean|listed|unknown)$" "$file"
}
# v1.5.3: der Abgleich mit osv.dev schreibt einen Zustand (ohne Netz der VM: failed, nie ok
# ohne Antwort); abgeschaltet steht dort off.
osv_written() {
  local file=/var/lib/posteulen-status/osv
  systemctl start posteulen-osv.service &&
    grep -Eq '^checked_at=[0-9]+$' "$file" && grep -Eq '^state=(ok|failed)$' "$file" &&
    panel_file osv-switch off &&
    systemctl start posteulen-osv.service && grep -q '^state=off$' "$file" &&
    panel_file osv-switch on
}
# v2.0.1: die Prüfung auf Einbruchsspuren hält beim ersten Lauf den Grundzustand fest, meldet
# danach eine ausführbare Datei in /tmp und übernimmt sie nach „Ist in Ordnung“.
ioc_works() {
  local file=/var/lib/posteulen-status/ioc id
  rm -rf /var/lib/posteulen-ioc
  systemctl start posteulen-ioc.service && grep -q '^state=ok$' "$file" &&
    grep -q '^findings=0$' "$file" && [[ $(stat -c %a /var/lib/posteulen-ioc) == 700 ]] || return 1
  install -m 0755 /dev/null /tmp/pe-ioc-test
  systemctl start posteulen-ioc.service
  rm -f /tmp/pe-ioc-test
  id=$(sed -n 's#^finding \([0-9a-f]*\) tmp /tmp/pe-ioc-test$#\1#p' "$file")
  [[ -n $id ]] && grep -q '^findings=1$' "$file" || return 1
  panel_file ioc-accept "$id"
  for _ in $(seq 30); do grep -q '^findings=0$' "$file" && break; sleep 1; done
  grep -q '^findings=0$' "$file" && [[ ! -e /var/lib/posteulen-panel/ioc-accept ]] &&
    grep -qxF 'tmp /tmp/pe-ioc-test' /var/lib/posteulen-ioc/baseline
}
auto_update_off() {
  panel_file auto-update-switch off
  systemctl start posteulen-autoupdate.service &&
    grep -q '^result=off$' /var/lib/posteulen-status/auto-update
}
report_written() {
  posteulen-cli report --component VM-Test --severity info --what Testeintrag --cause VM-Test --action nichts &&
    [[ $(sql "SELECT COUNT(*) AS n FROM error_log WHERE component = 'VM-Test'") == '[{"n":1}]' ]]
}
runs_as_service_user() {
  local pid
  pid=$(systemctl show --property MainPID --value posteulen.service)
  [[ $pid != 0 && $(stat -c %U "/proc/$pid") == posteulen ]]
}
# v3.3.5 (Audit S-01): zwei Dienste, zwei Benutzer. Aus dem Dienst der App heraus (gleicher Benutzer,
# gleicher Namensraum) sind Zugänge und Auslöser der Verwaltung unerreichbar.
panel_runs_as_own_user() {
  local pid
  pid=$(systemctl show --property MainPID --value posteulen-panel.service)
  [[ $pid != 0 && $(stat -c %U "/proc/$pid") == posteulen-panel ]] && ! grep -q "pid=$pid," <<<"$(ss -Hltnp)"
}
panel_out_of_reach() {
  local pid
  [[ $(stat -c '%a %U:%G' /var/lib/posteulen-panel) == '700 posteulen-panel:posteulen-panel' ]] &&
    [[ $(stat -c '%a %U' /var/lib/posteulen-panel/panel.sqlite) == '600 posteulen-panel' ]] &&
    ! runuser -u posteulen -- cat /var/lib/posteulen-panel/panel.sqlite >/dev/null 2>&1 &&
    ! runuser -u posteulen -- sh -c ': >/var/lib/posteulen-panel/tor-apply' 2>/dev/null || return 1
  pid=$(systemctl show --property MainPID --value posteulen.service)
  ! nsenter -t "$pid" -m runuser -u posteulen -- ls /var/lib/posteulen-panel >/dev/null 2>&1
}
# Die Befehle für neue Zugänge gelingen nur über posteulen-cli, nicht als Benutzer der App.
panel_reset_refused() {
  local before
  before=$(bots_access)
  ! runuser -u posteulen -- env POSTEULEN_ENV=production POSTEULEN_DOMAIN="$DOMAIN" \
    POSTEULEN_DATA_DIR=/var/lib/posteulen POSTEULEN_PANEL_DIR=/var/lib/posteulen-panel \
    node /opt/posteulen/current/backend/src/cli.ts bots-reset >/tmp/reset.log 2>&1 &&
    grep -q 'posteulen-panel' /tmp/reset.log && [[ $(bots_access) == "$before" ]]
}
panel_socket_only_for_caddy() {
  [[ $(stat -c '%U:%G %a' /run/posteulen-panel) == 'posteulen-panel:posteulen-web 2750' ]] &&
    [[ $(stat -c '%U:%G %a' /run/posteulen-panel/admin.sock) == 'posteulen-panel:posteulen-web 660' ]] &&
    [[ ! -e /run/posteulen/admin.sock && ! -e /run/posteulen/bots.sock ]] &&
    ! runuser -u posteulen -- curl -s --max-time 5 --unix-socket /run/posteulen-panel/admin.sock http://x/api/health 2>/dev/null | grep -q status
}
# Beide schreiben in dieselbe Datenbank; nichts von den Zugängen steht noch darin.
shared_database() {
  [[ $(stat -c '%a %U:%G' /var/lib/posteulen) == '2770 posteulen:posteulen' ]] &&
    [[ $(stat -c '%a %G' /var/lib/posteulen/posteulen.sqlite) == '660 posteulen' ]] &&
    [[ $(sql "SELECT name FROM sqlite_master WHERE name IN ('admin','bots_admin','admin_sessions')") == '[]' ]] &&
    runuser -u posteulen-panel -- node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/var/lib/posteulen/posteulen.sqlite');d.exec('PRAGMA busy_timeout=5000');d.prepare('INSERT INTO panel_signals (body) VALUES (?)').run('{\"wake\":true,\"central\":false,\"replies\":false,\"push\":[],\"hints\":[]}')" &&
    sleep 3 && [[ $(sql 'SELECT COUNT(*) AS n FROM panel_signals') == '[{"n":0}]' ]]
}
# Neustart und Anhalten der App nehmen die Verwaltung mit.
panel_follows() {
  local before after
  before=$(systemctl show --property MainPID --value posteulen-panel.service)
  systemctl restart posteulen
  sleep 3
  after=$(systemctl show --property MainPID --value posteulen-panel.service)
  [[ $after != 0 && $after != "$before" ]] || return 1
  systemctl stop posteulen
  ! systemctl is-active --quiet posteulen-panel.service || return 1
  systemctl start posteulen
  sleep 3
  systemctl is-active --quiet posteulen-panel.service
}
memory_used() {
  local unit pid
  for unit in posteulen posteulen-panel; do
    pid=$(systemctl show --property MainPID --value "$unit.service")
    echo "   Arbeitsspeicher $unit: $(($(awk '/^Rss:/ {print $2}' "/proc/$pid/smaps_rollup") / 1024)) MB, davon allein genutzt $(($(awk '/^Pss:/ {print $2}' "/proc/$pid/smaps_rollup") / 1024)) MB"
  done
}
process_checks() {
  check "Verwaltung läuft als posteulen-panel, ohne TCP-Port ($1)" panel_runs_as_own_user
  check "Zugänge und Auslöser der Verwaltung für die App unerreichbar ($1)" panel_out_of_reach
  check "bots-reset als Benutzer der App scheitert ($1)" panel_reset_refused
  check "Sockets der Verwaltung nur für Caddy ($1)" panel_socket_only_for_caddy
  check "Gemeinsame Spieldatenbank, Signale kommen an ($1)" shared_database
  check "Neustart und Anhalten wirken auf beide Dienste ($1)" panel_follows
  memory_used
}
secrets_permissions() { [[ $(stat -c '%a %U %G' /etc/posteulen/secrets.json) == '640 root posteulen' ]]; }
# v3.2.0 (Audit S-12): Node lauscht auf keinem TCP-Port mehr, nur auf Unix-Sockets, die allein
# Caddy (Gruppe posteulen-web) öffnen darf; ein anderer Benutzer kommt nicht hinein.
no_tcp_listener() {
  local pid
  pid=$(systemctl show --property MainPID --value posteulen.service)
  [[ $pid != 0 ]] && ! grep -q "pid=$pid," <<<"$(ss -Hltnp)"
}
sockets_only_for_caddy() {
  [[ $(stat -c '%U:%G %a' /run/posteulen) == 'posteulen:posteulen-web 2750' ]] &&
    [[ $(stat -c '%U:%G %a' /run/posteulen/user.sock) == 'posteulen:posteulen-web 660' ]] &&
    # Caddy erhält die Gruppe über SupplementaryGroups seines Drop-ins, nicht als Mitglied.
    grep -Eq "^Groups:.*\\b$(getent group posteulen-web | cut -d: -f3)\\b" \
      "/proc/$(systemctl show --property MainPID --value caddy.service)/status" &&
    ! runuser -u nobody -- curl -s --max-time 5 --unix-socket /run/posteulen/user.sock http://x/api/health 2>/dev/null | grep -q status &&
    curl -s --max-time 5 --unix-socket /run/posteulen/user.sock http://x/api/health | grep -q '"status":"ok"'
}
# v3.2.0 (Audit S-02): Caddys Admin-API nur als Socket (Verzeichnis 0700 caddy), nicht auf :2019.
caddy_admin_socket_only() {
  ! grep -q ':2019 ' <<<"$(ss -Hltn)" && [[ -S /run/caddy/admin.sock ]] &&
    [[ $(stat -c '%U %a' /run/caddy) == 'caddy 700' ]] && systemctl reload caddy
}
# v3.2.0 (Audit S-08): die Härtung steht vor allen anderen Dateien und wirkt laut sshd -T.
ssh_hardening_works() {
  local effective
  # Erst einlesen: „sshd -T | grep -q“ bricht sshd mit SIGPIPE ab, sobald grep fündig wird (pipefail).
  effective=$(sshd -T) || return 1
  [[ -f /etc/ssh/sshd_config.d/00-posteulen.conf && ! -e /etc/ssh/sshd_config.d/50-posteulen.conf ]] &&
    grep -qx 'passwordauthentication no' <<<"$effective" && grep -qx 'kbdinteractiveauthentication no' <<<"$effective"
}
no_access_log() { ! grep -Eq '^\s*log\s*$' /etc/caddy/Caddyfile; }
firewall_active() { ufw status | grep -q 'Status: active'; }
hardening_score() {
  local score
  score=$(systemd-analyze security "$1" 2>/dev/null | sed -n 's/.*Overall exposure level for [^:]*: \([0-9.]*\).*/\1/p')
  echo "   Exposure: $score"
  awk -v s="$score" 'BEGIN {exit !(s <= 2.5)}'
}
update_backup_exists() { compgen -G '/var/backups/posteulen/*-update.sqlite.age' >/dev/null; }
ACCOUNT_NAME='Vm Testeule'
ACCOUNT_PASSWORD='ein langes Passwort fuer die VM'
account() {
  NODE_EXTRA_CA_CERTS=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
    node /opt/posteulen/current/deploy/test/vm-account.ts "$1" "$ACCOUNT_NAME" "$ACCOUNT_PASSWORD"
}
has_previous_marker() { [[ $(sql "SELECT value FROM settings WHERE key = 'vmtest-vorher'") == *bleibt* ]]; }
has_account_support() { [[ -f /opt/posteulen/current/deploy/test/vm-account.ts ]]; }
# v0.8: das Bots-Kontrollzentrum (bots.<domain>) mit eigenem Zugang.
has_bots_support() { grep -q 'bots-init' /opt/posteulen/current/backend/src/cli.ts 2>/dev/null; }
bots_health() { curl -s --insecure --resolve "bots.$DOMAIN:443:127.0.0.1" "https://bots.$DOMAIN/api/health" | grep -q '"api":"bots"'; }
bots_access() { panel_sql "SELECT opaque_record FROM bots_admin" | sha256sum | cut -d' ' -f1; }
bots_backup_ok() {
  local zip
  zip=$(find /var/backups/posteulen -name 'posteulen-bots-*-taeglich.zip' | sort | tail -1)
  [[ -n $zip && $(head -c 2 "$zip") == PK && $(stat -c %a "$zip") == 600 ]]
}
has_letter_support() { grep -q 'letters-check' /opt/posteulen/current/deploy/test/vm-account.ts 2>/dev/null; }
letters() {
  NODE_EXTRA_CA_CERTS=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
    node /opt/posteulen/current/deploy/test/vm-account.ts "$1" "$ACCOUNT_NAME" "$ACCOUNT_PASSWORD" "${2:-}"
}
# v0.9: Onion-Dienst (SPEC 16.5).
has_tor_support() { [[ -x /opt/posteulen/current/deploy/tor.sh ]]; }
onion() { tr -d '[:space:]' </etc/posteulen/onion/hostname 2>/dev/null; }
tor_running() { systemctl is-active --quiet tor@posteulen; }
onion_keys_saved() {
  [[ $(stat -c '%a %U' /etc/posteulen/onion) == '700 root' ]] &&
    [[ $(stat -c '%a %U' /etc/posteulen/onion/hs_ed25519_secret_key) == '600 root' ]] &&
    cmp -s /etc/posteulen/onion/hs_ed25519_secret_key /var/lib/tor-instances/posteulen/onion/hs_ed25519_secret_key
}
onion_local() { curl -s --max-time 10 -H "Host: $(onion)" http://127.0.0.1:3005/api/health | grep -q '"status":"ok"'; }
# v1.4: eigene Onion-Adressen für Adminpanel und Bots-Kontrollzentrum (SPEC 16.5).
has_panel_onions() { grep -q 'PE_ONION_KEYS_ADMIN' /opt/posteulen/current/deploy/lib.sh 2>/dev/null; }
onion_of() { tr -d '[:space:]' <"/etc/posteulen/onion-$1/hostname" 2>/dev/null; }
panel_onion_local() {
  local port=3006
  [[ $1 == bots ]] && port=3007
  curl -s --max-time 10 -H "Host: $(onion_of "$1")" "http://127.0.0.1:$port/api/health" | grep -q "\"api\":\"$1\""
}
panel_keys_saved() {
  [[ $(stat -c '%a %U' "/etc/posteulen/onion-$1") == '700 root' ]] &&
    cmp -s "/etc/posteulen/onion-$1/hs_ed25519_secret_key" "/var/lib/tor-instances/posteulen/onion-$1/hs_ed25519_secret_key"
}
onion_loopback_only() { ! ss -Hltn | grep -E ':300[4-9] ' | grep -vq '127.0.0.1'; }
onion_location() {
  curl -s --insecure -o /dev/null -D - --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" | grep -qi "^onion-location: http://$(onion)/"
}
no_onion_location() {
  ! curl -s --insecure -o /dev/null -D - --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" | grep -qi '^onion-location:'
}
footer_link() {
  curl -s --insecure --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/api/onion" | grep -q "\"url\":\"http://$(onion)/\""
}
www_redirect() {
  curl -s --insecure -o /dev/null -D - --resolve "www.$DOMAIN:443:127.0.0.1" "https://www.$DOMAIN/hilfe?x=1" |
    grep -qi "^location: https://$DOMAIN/hilfe?x=1"
}
onion_over_tor() {
  local _
  for _ in 1 2 3 4; do
    curl -s --max-time 60 --proxy "socks5h://localhost/run/tor-instances/posteulen/socks" "http://$(onion)/api/health" | grep -q '"status":"ok"' && return 0
  done
  return 1
}
wait_for() {
  local _
  for _ in $(seq 1 30); do "$@" && return 0; sleep 2; done
  return 1
}
tor_stopped() { ! tor_running; }
tor_checks() {
  check "Tor-Instanz läuft ($1)" tor_running
  check "Onion-Adresse unverändert ($1)" test "$(onion)" = "$onion_before"
  check "Onion-Seite antwortet lokal ($1)" onion_local
  if [[ -n $admin_onion_before ]] && has_panel_onions; then
    check "Onion-Adressen von Adminpanel und Kontrollzentrum unverändert ($1)" \
      test "$(onion_of admin) $(onion_of bots)" = "$admin_onion_before $bots_onion_before"
    check "Onion-Seite des Adminpanels antwortet lokal ($1)" panel_onion_local admin
  fi
}
# v1.4.1: schlanke Releases (SPEC 16.3) – kein dauerhaftes Repository, nur aktives und voriges
# Release, ohne Bildquellen und Zwischenbilder, leeres Staging, geleerter npm-Cache.
has_lean_releases() { grep -q 'trim_release' /opt/posteulen/current/deploy/lib.sh 2>/dev/null; }
release_count() { find /opt/posteulen/releases -mindepth 1 -maxdepth 1 -type d | wc -l; }
no_build_sources() {
  ! compgen -G '/opt/posteulen/releases/*/images' >/dev/null &&
    ! compgen -G '/opt/posteulen/releases/*/web/src/generated/owl-images' >/dev/null
}
all_built() {
  local ui
  for ui in web admin bots; do [[ -f /opt/posteulen/current/$ui/dist/index.html ]] || return 1; done
}
staging_empty() { [[ -z $(ls -A /opt/posteulen/staging 2>/dev/null) ]]; }
lean_checks() {
  has_lean_releases || return 0
  check "Kein dauerhaftes Update-Repository ($1)" test ! -e /opt/posteulen/repo
  check "Höchstens zwei Releases, aktiv und vorig ($1)" test "$(release_count)" -le 2
  check "Keine Bildquellen und Zwischenbilder in den Releases ($1)" no_build_sources
  check "Aktives Release vollständig gebaut ($1)" all_built
  check "Staging leer ($1)" staging_empty
  check "npm-Cache des Builds geleert ($1)" test ! -e /var/cache/posteulen/npm
  echo "   Belegung ($1): $(du -sh /opt/posteulen | cut -f1) unter /opt/posteulen, $(du -sh /opt/posteulen/current/ | cut -f1) aktives Release"
}
# v3.3.1: Schutz gegen Zugriffe beim Serveranbieter (SPEC 16.2) – der Gastagent lief vorher
# wirklich (virtio-serial in run-vm-tests.sh), danach ist er weg und gesperrt, cloud-init ist aus,
# und die Prüfung auf Einbruchsspuren meldet die gesperrte Unit nicht.
has_hoster_protection() { grep -q 'hoster_protection' /opt/posteulen/current/deploy/lib.sh 2>/dev/null; }
hoster_protected() {
  [[ $(dpkg-query -W -f='${db:Status-Status}' qemu-guest-agent 2>/dev/null) != installed ]] &&
    [[ $(readlink /etc/systemd/system/qemu-guest-agent.service) == /dev/null ]] &&
    ! systemctl is-active --quiet qemu-guest-agent.service &&
    [[ -f /etc/cloud/cloud-init.disabled ]]
}
ioc_ignores_mask() {
  systemctl start posteulen-ioc.service && ! grep -q 'qemu-guest-agent' /var/lib/posteulen-status/ioc
}
# v3.3.4 (Audit H-01, M-04, M-05, M-10, M-11, M-13): eigene Caddy-Regeln, SSH-Port, Schalter der
# Panels im Tor-Netz, abgeschottete Helfer, Reste abgebrochener Sicherungen, Protokoll der Übernahmen.
has_local_rule_support() { grep -q 'ensure_local_rules' /opt/posteulen/current/deploy/lib.sh 2>/dev/null; }
etc_permissions() {
  [[ $(stat -c '%a %U:%G' /etc/posteulen) == '711 root:posteulen' ]] &&
    [[ $(stat -c '%a %U:%G' /etc/posteulen/local) == '750 root:caddy' ]] &&
    [[ $(stat -c '%a %U:%G' /etc/posteulen/service.env) == '640 root:posteulen' ]] &&
    runuser -u caddy -- cat /etc/posteulen/local/admin-00-leer.caddy >/dev/null &&
    ! runuser -u nobody -- ls /etc/posteulen 2>/dev/null &&
    ! runuser -u nobody -- cat /etc/posteulen/service.env /etc/posteulen/posteulen.conf \
      /etc/posteulen/secrets.json /etc/posteulen/onion/hostname 2>/dev/null | grep -q .
}
web_code() { curl -s --insecure -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$1:443:127.0.0.1" "https://$1$2"; }
onion_code() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H "Host: $(onion_of "$1")" "http://127.0.0.1:$2$3"; }
admin_rule() {
  printf '@nicht_erlaubt not remote_ip %s\nrespond @nicht_erlaubt 403\n' "$1" >/etc/posteulen/local/admin-allowlist.caddy
  # Wie eine Datei, die der Betreiber mit enger Umask anlegt: configure.sh macht sie für Caddy lesbar.
  chmod 0600 /etc/posteulen/local/admin-allowlist.caddy
  /opt/posteulen/current/deploy/configure.sh >/dev/null
}
admin_blocked() {
  admin_rule 203.0.113.7/32 || return 1
  local codes
  codes="$(web_code "admin.$DOMAIN" /) $(web_code "admin.$DOMAIN" /api/health) $(web_code "admin.$DOMAIN" /assets/x.js) $(onion_code admin 3006 /) $(onion_code admin 3006 /api/health)"
  echo "   Adminpanel mit fremder Freigabeliste: $codes"
  [[ $codes == '403 403 403 403 403' && $(web_code "$DOMAIN" /) == 200 && $(web_code "bots.$DOMAIN" /) == 200 ]]
}
health_check_ok() {
  # Erst alles in die Datei: „grep -q“ am Ende einer Pipe schließt sie beim ersten Treffer, und die
  # Zeilen danach gälten mit pipefail als Fehler.
  bash -c "source /opt/posteulen/current/deploy/lib.sh && health_check '$DOMAIN' 1" >/tmp/health.log 2>&1 &&
    grep -q 'Funktionsprüfung bestanden' /tmp/health.log && ! grep -q Warnung /tmp/health.log && return 0
  sed 's/^/   /' /tmp/health.log
  return 1
}
admin_allowed() { admin_rule 127.0.0.1/32 && [[ $(web_code "admin.$DOMAIN" /) == 200 ]]; }
ssh_port_opened() {
  printf 'Port 22\nPort 2022\n' >/etc/ssh/sshd_config.d/10-vmtest.conf
  /opt/posteulen/current/deploy/configure.sh >/dev/null
  local rules
  rules=$(ufw status)
  rm -f /etc/ssh/sshd_config.d/10-vmtest.conf
  ufw delete allow 2022/tcp >/dev/null
  systemctl reload ssh
  grep -q '^22/tcp' <<<"$rules" && grep -q '^2022/tcp' <<<"$rules"
}
panel_switch() {
  panel_sql "INSERT INTO settings (key, value) VALUES ('tor_admin_enabled', '$1') ON CONFLICT (key) DO UPDATE SET value = excluded.value" >/dev/null
  systemctl restart posteulen
  sleep 2
  flock -w 900 /run/posteulen-update.lock true
}
admin_announced() {
  curl -s --insecure -o /dev/null -D - --resolve "admin.$DOMAIN:443:127.0.0.1" "https://admin.$DOMAIN/" | grep -qi '^onion-location:'
}
panel_off() { [[ $(onion_code admin 3006 /) == 503 && $(onion_code admin 3006 /api/health) == 503 && $(onion_code bots 3007 /) == 200 ]] && ! admin_announced; }
panel_on() { [[ $(onion_code admin 3006 /) == 200 ]] && admin_announced; }
# Wie das Backend: Schalter schreiben, danach den Auftrag anlegen – kurz nach dem vorigen Umschalten,
# also während der Helfer noch läuft oder gerade endet.
switches_never_lost() {
  local pause value
  for pause in 0 0.3 0.6 1 1.5 2; do
    for value in off on; do
      runuser -u posteulen-panel -- sh -c "cd /var/lib/posteulen-panel && echo $value >.vmtest && mv .vmtest tor-admin-switch && echo 1 >tor-apply"
      if [[ $value == off ]]; then wait_for admin_onion_code 503 || return 1; else wait_for admin_onion_code 200 || return 1; fi
      sleep "$pause"
    done
  done
}
admin_onion_code() { [[ $(onion_code admin 3006 /) == "$1" ]]; }
helper_ok() { systemctl start "$1" && [[ $(systemctl show -p Result --value "$1") == success ]]; }
tor_failed_reports() {
  sql "DELETE FROM error_log WHERE component = 'Tor'" >/dev/null
  helper_ok posteulen-tor-failed.service && [[ $(sql "SELECT COUNT(*) AS n FROM error_log WHERE component = 'Tor'") == '[{"n":1}]' ]]
}
stale_parts_removed() {
  touch -d '2 days ago' /var/backups/posteulen/alt.sqlite.age.part /var/backups/posteulen/snapshots/alt.sqlite.part
  touch /var/backups/posteulen/laufend.part
  helper_ok posteulen-backup.service || return 1
  local left
  left=$(find /var/backups/posteulen -name '*.part')
  rm -f /var/backups/posteulen/laufend.part
  [[ $left == /var/backups/posteulen/laufend.part ]]
}
# Die Sicherung startet danach die automatischen Updates (OnSuccess). Hier abgeschaltet, und zwar
# erst jetzt: Bei jedem Start schreibt das Backend den Schalter neu. Ein echtes Update hielte die
# Update-Sperre, auf die der Tor-Helfer der folgenden Prüfungen wartet.
nightly_ok() {
  panel_file auto-update-switch off
  helper_ok posteulen-nightly.service || return 1
  auto_update_off
}
v334_checks() {
  echo "── 2a. Eigene Caddy-Regeln, SSH-Port, Schalter der Panels, Helfer (v3.3.4)"
  check "/etc/posteulen: Caddy liest local/, sonst niemand" etc_permissions
  check "Eigene Regel sperrt das Adminpanel wirklich (403, auch im Tor-Netz)" admin_blocked
  check "Funktionsprüfung besteht trotz gesperrtem Adminpanel" health_check_ok
  check "Eigene Regel lässt eine erlaubte Adresse durch" admin_allowed
  rm -f /etc/posteulen/local/admin-allowlist.caddy
  check "Ohne Regel wieder offen" bash -c "/opt/posteulen/current/deploy/configure.sh >/dev/null"
  check "Adminpanel antwortet wieder" test "$(web_code "admin.$DOMAIN" /)" = 200
  check "Firewall öffnet den Port, auf dem SSH lauscht" ssh_port_opened
  check "Einbruchsspuren: Übernahme steht im Protokoll von root" bash -c "posteulen-cli ioc | grep -q 'tmp /tmp/pe-ioc-test'"
  check "Reste abgebrochener Sicherungen verschwinden, laufende bleiben" stale_parts_removed
  check "Nächtliche Sicherung läuft abgeschottet" nightly_ok
  if has_panel_onions; then
    panel_switch 0
    check "Adminpanel im Tor-Netz aus: nur noch 503, nicht mehr angekündigt" wait_for panel_off
    panel_switch 1
    check "Adminpanel im Tor-Netz an: Anmeldeseite wieder da" wait_for panel_on
    check "Schalter umgelegt, während der Tor-Helfer läuft: nichts geht verloren" switches_never_lost
    check "Tor-Helfer läuft abgeschottet" helper_ok posteulen-tor-apply.service
    check "Meldung eines Tor-Ausfalls läuft abgeschottet" tor_failed_reports
    helper_ok posteulen-tor-apply.service || true
  fi
}
account_registered=0
wait_delivered() {
  local _
  # v3.3.0: der neueste Brief zwischen Menschen (nach einem Update liegen schon Briefe der vorigen Stufe da);
  # jede Teilstrecke dauert mindestens 5 Minuten (SPEC 9.4.7), also höchstens 8 Minuten warten.
  for _ in $(seq 1 96); do
    [[ $(sql "SELECT status FROM letters WHERE ciphertext IS NOT NULL ORDER BY sent_at DESC, rowid DESC LIMIT 1") == *delivered* ]] && return 0
    sleep 5
  done
  diag
  return 1
}
diag() {
  echo "   Diagnose: $(date -u +%H:%M:%S) UTC"
  sql "SELECT type, due_at, attempts FROM scheduled_events" | sed 's/^/   Warteschlange: /'
  sql "SELECT status, arrives_at, sent_at FROM letters" | sed 's/^/   Briefe: /'
  sql "SELECT what, cause FROM error_log" | sed 's/^/   Fehlerprotokoll: /'
  node -e 'console.log("   Jetzt (ms):", Date.now())'
  journalctl -u posteulen -u posteulen-panel --no-pager -n 25 | sed 's/^/   journal: /'
}

apt-get update -qq && apt-get install -y -qq git qemu-guest-agent >/dev/null
systemctl start qemu-guest-agent.service || true
check "QEMU-Gastagent läuft vor der Installation (Ausgangslage)" systemctl is-active --quiet qemu-guest-agent.service
git clone --quiet --bare /var/tmp/posteulen.bundle /srv/posteulen.git
# v1.2.1: Platz für den Test lassen (das Bundle mit allen Bildern ist gut 1,5 GB groß).
rm -f /var/tmp/posteulen.bundle
git -C /srv/posteulen.git config uploadpack.allowFilter true
git clone --quiet /srv/posteulen.git /root/posteulen
printf '127.0.0.1 %s admin.%s bots.%s www.%s\n' "$DOMAIN" "$DOMAIN" "$DOMAIN" "$DOMAIN" >>/etc/hosts

# v3.3.5: Übernahme der Zugänge aus einer Version vor der Prozesstrennung und zurück.
old_access() { sql "SELECT opaque_record FROM bots_admin" | sha256sum | cut -d' ' -f1; }
old_switch='' old_bots_access=''
previous_panel_checks() {
  [[ -n $old_bots_access ]] || return 0
  check "Zugang des Kontrollzentrums beim Update übernommen" test "$(bots_access)" = "$old_bots_access"
  check "Abgeschalteter Tor-Schalter des Adminpanels übernommen" test "$(cat /var/lib/posteulen-panel/tor-admin-switch)" = "$old_switch"
  process_checks "Update von $previous"
  check "--rollback auf $previous (ein Dienst)" posteulen-update --rollback --yes
  check "Version $previous antwortet wieder" test "$(api_version)" = "${previous#v}"
  check "Zugang steht wieder in der Spieldatenbank" test "$(old_access)" = "$old_bots_access"
  check "Dienst der Verwaltung ist weg" bash -c "[[ ! -e /etc/systemd/system/posteulen-panel.service ]] && ! systemctl is-active --quiet posteulen-panel.service"
  check "Adminpanel und Kontrollzentrum antworten" bash -c "curl -s --insecure --resolve 'admin.$DOMAIN:443:127.0.0.1' 'https://admin.$DOMAIN/api/health' | grep -q '\"api\":\"admin\"'"
  # Die Tor-Schalter der alten Version wirken wieder: umlegen wie im Adminpanel, der Helfer folgt.
  check "Startsperre von Tor liest wieder den alten Schalter" \
    grep -q ' /var/lib/posteulen/tor-switch ' /etc/systemd/system/tor@posteulen.service.d/posteulen.conf
  sql "INSERT INTO settings (key, value) VALUES ('tor_admin_enabled', '1') ON CONFLICT (key) DO UPDATE SET value = excluded.value" >/dev/null
  systemctl restart posteulen
  check "Tor-Schalter der alten Version wirken nach dem Rückfall" wait_for panel_on
  # Ein in der Zwischenzeit geänderter Zugang muss beim nächsten Update gelten.
  posteulen-cli bots-reset >/dev/null
  local changed
  changed=$(old_access)
  git -C /root/posteulen show "$v1:deploy/allowed_signers" >>/opt/posteulen/current/deploy/allowed_signers
  flock -w 900 /run/posteulen-update.lock true || true
  check "Erneutes Update auf $v1" posteulen-update "$v1" --yes
  check "Der zuletzt geänderte Zugang gilt" test "$(bots_access)" = "$changed"
  [[ $account_registered -eq 1 ]] && check "Konto nach Rückfall und erneutem Update" account login
  check "Der zuletzt geänderte Tor-Schalter gilt" wait_for panel_on
}

if [[ -n $previous ]]; then
  echo "── 0. Installation der vorigen Stufe ($previous) und Update auf $v1"
  git -C /root/posteulen checkout --quiet "$previous"
  check "install.sh ($previous)" /root/posteulen/deploy/install.sh --domain "$DOMAIN" --test-mode --yes \
    --repo file:///srv/posteulen.git --ref "$previous" --ssh-hardening ja
  sql "INSERT INTO settings (key, value) VALUES ('vmtest-vorher', 'bleibt')" >/dev/null
  # Konto mit dem Code der vorigen Stufe anlegen (SPEC 17.6: Konten melden sich nach dem Update an).
  if has_account_support && posteulen-cli admin-init >/dev/null 2>&1; then
    sql "UPDATE settings SET value = 'open' WHERE key = 'registration_mode'" >/dev/null
    check "Testkonto mit $previous registrieren" account register && account_registered=1
  fi
  before_update=$(fingerprint)
  if [[ ! -f /opt/posteulen/current/deploy/systemd/posteulen-panel.service ]] && has_bots_support; then
    old_bots_access=$(old_access) old_switch=off
    sql "INSERT INTO settings (key, value) VALUES ('tor_admin_enabled', '0') ON CONFLICT (key) DO UPDATE SET value = excluded.value" >/dev/null
    systemctl restart posteulen
    sleep 3
  fi
  # Seit v0.6.1 prüft schon die installierte Vorversion jede Signatur gegen ihre eigene
  # allowed_signers (Schlüssel des Auftraggebers). Die Test-Tags trägt der Testschlüssel: Ihm
  # vertraut die Vorversion hier zusätzlich – das steht für die echte Signatur des Auftraggebers.
  git -C /root/posteulen show "$v1:deploy/allowed_signers" >>/opt/posteulen/current/deploy/allowed_signers
  # Vorversionen brechen ab, solange der Tor-Helfer (Pfad-Unit nach der Installation) die
  # Update-Sperre hält – darauf warten (seit 1.0 wartet posteulen-update selbst).
  flock -w 900 /run/posteulen-update.lock true || true
  check "posteulen-update $v1 (von $previous)" posteulen-update "$v1" --yes
  check "Version $v1 antwortet" test "$(api_version)" = "${v1#v}"
  check "Daten der vorigen Stufe erhalten" has_previous_marker
  check "Geheimnisse beim Update unverändert" test "$(fingerprint)" = "$before_update"
  [[ $account_registered -eq 1 ]] && check "Konto der vorigen Stufe meldet sich nach dem Update an" account login
  # v1.4.1: die einmalige Umstellung – das frühere Update-Repository ist weg, alte Releases sind
  # verkleinert bzw. entfernt.
  lean_checks "Update von $previous"
  previous_panel_checks
  if has_hoster_protection; then
    check "QEMU-Gastagent entfernt und gesperrt, cloud-init aus (Update von $previous)" hoster_protected
    check "Einbruchsprüfung meldet die gesperrte Unit nicht" ioc_ignores_mask
  fi
else
  echo "── 1. Frische Installation ($v1)"
  git -C /root/posteulen checkout --quiet "$v1"
  start=$(date +%s)
  check "install.sh läuft fehlerfrei durch" /root/posteulen/deploy/install.sh --domain "$DOMAIN" --test-mode --yes \
    --repo file:///srv/posteulen.git --ref "$v1" --ssh-hardening ja
  echo "   Dauer: $(($(date +%s) - start)) s"
  check "Version $v1 antwortet" test "$(api_version)" = "${v1#v}"
  lean_checks "Installation"
  has_hoster_protection && check "QEMU-Gastagent entfernt und gesperrt, cloud-init aus (Installation)" hoster_protected
fi
git -C /root/posteulen checkout --quiet "$v1"
if has_account_support; then
  check "Adminzugang angelegt" bash -c "posteulen-cli admin-init | grep -q 'vorhanden'"
fi
if has_bots_support; then
  check "Zugang zum Bots-Kontrollzentrum angelegt" bash -c "posteulen-cli bots-init | grep -q 'vorhanden'"
  check "bots.$DOMAIN antwortet" bots_health
  bots_before=$(bots_access)
fi
if has_account_support; then
  sql "UPDATE settings SET value = 'open' WHERE key = 'registration_mode'" >/dev/null
  if [[ $account_registered -eq 0 ]]; then
    check "Testkonto registrieren (über HTTPS)" account register
  fi
  check "Testkonto meldet sich an" account login
fi
if has_letter_support; then
  check "Zweites Konto, Koppeln und Brief (Ende-zu-Ende)" letters letters-setup
  check "Absender liest den eigenen Brief" letters letters-check
  # Beide Konten wohnen am selben Ort: Die Aushilfseule dreht eine Runde von 5 Minuten (SPEC 9.4.7),
  # dann stellt die Warteschlange zu (SPEC 4.5).
  check "Warteschlange stellt den Brief zu (höchstens 8 Minuten)" wait_delivered
  check "Empfänger liest den Brief" letters letters-check --delivered
fi
check "Dienst läuft als posteulen" runs_as_service_user
check "Geheimnis-Datei 0640 root:posteulen" secrets_permissions
check "Node lauscht auf keinem TCP-Port" no_tcp_listener
check "Sockets des Backends nur für Caddy" sockets_only_for_caddy
check "Caddy-Admin-API nur als Socket, Neuladen klappt" caddy_admin_socket_only
check "Kein Access-Log in Caddy" no_access_log
check "Fehlende Programmdateien: 404 ohne Speichern, vorhandene dauerhaft (alle drei Seiten)" built_files
check "Firewall aktiv" firewall_active
# v0.8.2: Firewall auch für IPv6, jeder Hostname über jede eigene Adresse.
grep -q 'address_check' /opt/posteulen/current/deploy/lib.sh 2>/dev/null &&
  check "Firewall öffnet 443 auch für IPv6" bash -c "ufw status | grep -q '443/tcp (v6)'"
grep -q 'address_check' /opt/posteulen/current/deploy/lib.sh 2>/dev/null &&
  check "Jeder Hostname über jede eigene Adresse" bash -c "source /opt/posteulen/current/deploy/lib.sh && address_check '$DOMAIN' 1 2>&1 | grep -q 'über alle ihre Adressen'"
check "SSH nur mit Schlüssel (wirksam laut sshd -T)" ssh_hardening_works
check "Backup-Timer aktiv" systemctl is-active --quiet posteulen-backup.timer
# v1.2.1: Messwerte für das Server-Dashboard – eigener Zeitgeber als Dienstbenutzer.
if [[ -f /etc/systemd/system/posteulen-stats.timer ]]; then
  check "Messwert-Timer aktiv" systemctl is-active --quiet posteulen-stats.timer
  check "Messwert-Skript schreibt als posteulen" stats_written
fi
if [[ -f /etc/systemd/system/posteulen-check.timer ]]; then
  check "Zeitgeber für Laufzeit und Updates aktiv" systemctl is-active --quiet posteulen-check.timer
  check "Zeitgeber für Blocklisten aktiv" systemctl is-active --quiet posteulen-blocklists.timer
  check "Nächtliche Sicherung startet danach die automatischen Updates" bash -c \
    "grep -q '^Unit=posteulen-nightly.service' /etc/systemd/system/posteulen-backup.timer && grep -q '^OnSuccess=posteulen-autoupdate.service' /etc/systemd/system/posteulen-nightly.service"
  check "Server-Infos: Laufzeit, Debian, PostEulen (als posteulen)" server_info_written
  check "Blocklisten geprüft (Ergebnis je Liste)" blocklists_written
  if [[ -f /etc/systemd/system/posteulen-osv.timer ]]; then
    check "Zeitgeber für osv.dev aktiv" systemctl is-active --quiet posteulen-osv.timer
    check "Abgleich mit osv.dev schreibt ok/failed, abgeschaltet off" osv_written
  fi
  if [[ -f /etc/systemd/system/posteulen-ioc.timer ]]; then
    check "Zeitgeber für Einbruchsspuren aktiv" systemctl is-active --quiet posteulen-ioc.timer
    check "Einbruchsspuren: Grundzustand, Fund, „Ist in Ordnung“" ioc_works
  fi
  check "Automatische Updates abgeschaltet: der Lauf endet sofort" auto_update_off
  check "posteulen-cli report schreibt ins Fehlerprotokoll" report_written
fi
check "systemd-Härtung der App (Bewertung ≤ 2,5)" hardening_score posteulen.service
check "systemd-Härtung der Verwaltung (Bewertung ≤ 2,5)" hardening_score posteulen-panel.service
process_checks "$v1"
onion_before=''
admin_onion_before=''
bots_onion_before=''
if has_tor_support; then
  echo "── 1a. Onion-Dienst (v0.9, SPEC 16.5)"
  check "Tor-Instanz tor@posteulen läuft" tor_running
  check "Onion-Adresse (v3) vorhanden" bash -c "[[ \$(tr -d '[:space:]' </etc/posteulen/onion/hostname) =~ ^[a-z2-7]{56}\\.onion\$ ]]"
  onion_before=$(onion)
  echo "   Onion-Adresse: $onion_before"
  check "Schlüssel maßgeblich gesichert (/etc/posteulen/onion, 0700/0600 root)" onion_keys_saved
  check "Standard-Tor-Client abgeschaltet" bash -c "! systemctl is-active --quiet tor@default"
  check "Onion-Seite antwortet lokal (http, ohne HSTS)" onion_local
  check "Onion-Listener nur auf localhost" onion_loopback_only
  check "Onion-Location auf der normalen Seite" onion_location
  check "Footer-Link nennt die Onion-Adresse" footer_link
  check "Service-Umgebung kennt die Onion-Adresse" grep -qx "POSTEULEN_ONION=$onion_before" /etc/posteulen/service.env
  if has_panel_onions; then
    echo "── 1b. Adminpanel und Bots-Kontrollzentrum im Tor-Netz (v1.4)"
    check "Onion-Adresse des Adminpanels (v3) vorhanden" bash -c "[[ \$(tr -d '[:space:]' </etc/posteulen/onion-admin/hostname) =~ ^[a-z2-7]{56}\\.onion\$ ]]"
    check "Onion-Adresse des Kontrollzentrums (v3) vorhanden" bash -c "[[ \$(tr -d '[:space:]' </etc/posteulen/onion-bots/hostname) =~ ^[a-z2-7]{56}\\.onion\$ ]]"
    admin_onion_before=$(onion_of admin)
    bots_onion_before=$(onion_of bots)
    check "Drei verschiedene Onion-Adressen" bash -c "[[ \$(printf '%s\\n' '$onion_before' '$admin_onion_before' '$bots_onion_before' | sort -u | wc -l) == 3 ]]"
    check "Schlüssel des Adminpanels maßgeblich gesichert" panel_keys_saved admin
    check "Schlüssel des Kontrollzentrums maßgeblich gesichert" panel_keys_saved bots
    check "Onion-Seite des Adminpanels antwortet lokal" panel_onion_local admin
    check "Onion-Seite des Kontrollzentrums antwortet lokal" panel_onion_local bots
    check "Service-Umgebung kennt beide Adressen" bash -c "grep -qx 'POSTEULEN_ONION_ADMIN=$admin_onion_before' /etc/posteulen/service.env && grep -qx 'POSTEULEN_ONION_BOTS=$bots_onion_before' /etc/posteulen/service.env"
  fi
  check "www leitet dauerhaft auf die Domain um (308, mit Pfad)" www_redirect
  check "Onion-Adresse über das Tor-Netz erreichbar" onion_over_tor
  echo "   Schalter im Adminpanel: aus (Einstellung in der Datenbank, Neustart gleicht ab)"
  panel_sql "INSERT INTO settings (key, value) VALUES ('tor_enabled', '0') ON CONFLICT (key) DO UPDATE SET value = excluded.value" >/dev/null
  systemctl restart posteulen
  check "Schalter aus: Tor gestoppt" wait_for tor_stopped
  check "Schalter aus: kein Onion-Location mehr" wait_for no_onion_location
  check "Schalter aus: normale Seite läuft" test "$(api_version)" = "${v1#v}"
  check "Schalter aus: Tor startet auch nicht von selbst" bash -c "systemctl start tor@posteulen; ! systemctl is-active --quiet tor@posteulen"
  panel_sql "UPDATE settings SET value = '1' WHERE key = 'tor_enabled'" >/dev/null
  systemctl restart posteulen
  # v1.5.3: tor.sh apply wartet auf die Update-Sperre, die auch die stündliche Prüfung
  # (posteulen-check, 5 min nach dem Start, apt-get update) hält – erst danach zählt die Zeit.
  flock -w 900 /run/posteulen-update.lock true
  check "Schalter an: Tor läuft wieder" wait_for tor_running
  check "Schalter an: Onion-Location wieder da" wait_for onion_location
  check "Schalter an: dieselbe Onion-Adresse" test "$(onion)" = "$onion_before"
fi

echo "── 2. Zweiter Lauf überschreibt nichts"
# v3.3.2: Der Tor-Helfer prüft nach dem Umschalten noch die Onion-Adresse und hält so lange die
# Update-Sperre; install.sh wartet nicht darauf, sondern bricht mit einem Hinweis ab.
flock -w 900 /run/posteulen-update.lock true
sql "INSERT INTO settings (key, value) VALUES ('vmtest-marker', 'bleibt')" >/dev/null
printf '# lokale Anpassung\n' >>/etc/posteulen/local/admin-00-leer.caddy
before=$(fingerprint)
check "install.sh erneut" /root/posteulen/deploy/install.sh --domain "$DOMAIN" --test-mode --yes --repo file:///srv/posteulen.git --ssh-hardening ja
check "Geheimnis-Datei und Backup-Schlüssel unverändert" test "$(fingerprint)" = "$before"
check "Datenbank-Inhalt erhalten" has_marker
check "Lokale Anpassung erhalten" grep -q '# lokale Anpassung' /etc/posteulen/local/admin-00-leer.caddy
check "Dienst läuft weiter" test "$(api_version)" = "${v1#v}"
has_account_support && check "Konto nach zweitem Lauf" account login
has_tor_support && tor_checks "zweiter Lauf"
has_local_rule_support && v334_checks

echo "── 3. Update $v1 → $v2"
check "posteulen-update --check" posteulen-update --check
check "posteulen-update $v2" posteulen-update "$v2" --yes
check "Version $v2 antwortet" test "$(api_version)" = "${v2#v}"
check "Daten erhalten" has_marker
check "Geheimnisse unverändert" test "$(fingerprint)" = "$before"
check "Verschlüsselte Sicherung vor dem Update" update_backup_exists
has_bots_support && check "Passwort des Kontrollzentrums beim Update unverändert" test "$(bots_access)" = "$bots_before"
has_account_support && check "Konto nach Update" account login
has_letter_support && check "Brief nach Update für beide lesbar" letters letters-check --delivered
has_tor_support && tor_checks "Update"
lean_checks "Update"

echo "── 3a. Nur signierte Tags (v0.6.1)"
if posteulen-update "$unsigned" --yes; then check "unsigniertes Tag abgelehnt" false; else check "unsigniertes Tag abgelehnt" true; fi
if posteulen-update "$renamed" --yes; then check "umbenanntes signiertes Tag abgelehnt" false; else check "umbenanntes signiertes Tag abgelehnt" true; fi
# v1.0: Ein älteres, echt signiertes Tag wird nicht als Update eingespielt (nur mit --allow-downgrade).
if posteulen-update "$v1" --yes; then check "ältere signierte Version abgelehnt" false; else check "ältere signierte Version abgelehnt" true; fi
check "Version $v2 läuft unverändert" test "$(api_version)" = "${v2#v}"
lean_checks "abgelehnte Versionen"

echo "── 4. Kaputtes Update $v2 → $v3 wird zurückgerollt"
if posteulen-update "$v3" --yes; then check "kaputtes Update schlägt fehl" false; else check "kaputtes Update schlägt fehl" true; fi
check "Version $v2 läuft wieder" test "$(api_version)" = "${v2#v}"
check "Daten nach Rückfall erhalten" has_marker
check "Kaputte Migration nicht in der DB" no_broken_table
has_account_support && check "Konto nach Rückfall" account login
has_letter_support && check "Brief nach Rückfall für beide lesbar" letters letters-check --delivered
has_tor_support && tor_checks "automatischer Rückfall"
lean_checks "automatischer Rückfall"
has_lean_releases && check "Release der kaputten Version entfernt" bash -c "! compgen -G '/opt/posteulen/releases/$v3-*' >/dev/null"

if has_lean_releases; then
  echo "── 4a. Kaputter Build $v2 → $v4: Staging wird entfernt (v1.4.1)"
  if posteulen-update "$v4" --yes; then check "kaputter Build schlägt fehl" false; else check "kaputter Build schlägt fehl" true; fi
  check "Version $v2 läuft unverändert" test "$(api_version)" = "${v2#v}"
  check "Kein Release der kaputten Version" bash -c "! compgen -G '/opt/posteulen/releases/$v4-*' >/dev/null"
  lean_checks "kaputter Build"
  has_account_support && check "Konto nach kaputtem Build" account login
fi

echo "── 5. posteulen-update --rollback ($v2 → $v1)"
check "Rollback" posteulen-update --rollback --yes
check "Version $v1 läuft" test "$(api_version)" = "${v1#v}"
check "Daten von vor dem Update" has_marker
has_account_support && check "Konto nach --rollback" account login
has_letter_support && check "Brief nach --rollback für beide lesbar" letters letters-check --delivered
has_tor_support && tor_checks "--rollback"
process_checks "--rollback"
lean_checks "--rollback"

echo "── 6. Sicherung und Wiederherstellung nach README.md"
check "Sicherung manuell" systemctl start posteulen-backup.service
has_bots_support && check "Tägliche Bot-Sicherung als ZIP (0600)" bots_backup_ok
onion_backup_ok() {
  local file
  file=$(find /var/backups/posteulen -name 'posteulen-onion-*-taeglich.tar.age' | sort | tail -1)
  [[ -n $file && $(stat -c %a "$file") == 600 ]] || return 1
  rm -rf /tmp/onion-test && install -d -m 0700 /tmp/onion-test
  age --decrypt --identity /root/posteulen-backup-schluessel.txt --output /tmp/onion-test/onion.tar "$file" || return 1
  tar -x -C /tmp/onion-test -f /tmp/onion-test/onion.tar || return 1
  cmp -s /tmp/onion-test/onion/hs_ed25519_secret_key /etc/posteulen/onion/hs_ed25519_secret_key &&
    { [[ ! -d /etc/posteulen/onion-admin ]] ||
      cmp -s /tmp/onion-test/onion-admin/hs_ed25519_secret_key /etc/posteulen/onion-admin/hs_ed25519_secret_key; }
  local result=$?
  rm -rf /tmp/onion-test
  return $result
}
has_tor_support && check "Onion-Schlüssel verschlüsselt in der Sicherung" onion_backup_ok
latest=$(find /var/backups/posteulen -name '*-taeglich.sqlite.age' | sort | tail -1)
check "Sicherung ist verschlüsselt (kein SQLite-Klartext)" bash -c "! head -c 16 \"\$1\" | grep -q 'SQLite format'" _ "$latest"
sql "DELETE FROM settings WHERE key = 'vmtest-marker'" >/dev/null
systemctl stop posteulen
(umask 077 && age --decrypt --identity /root/posteulen-backup-schluessel.txt --output /root/restore.sqlite "$latest")
rm -f /var/lib/posteulen/posteulen.sqlite-wal /var/lib/posteulen/posteulen.sqlite-shm
install -m 0600 -o posteulen -g posteulen /root/restore.sqlite /var/lib/posteulen/posteulen.sqlite
rm -f /root/restore.sqlite
check "posteulen-cli migrate nach Wiederherstellung" posteulen-cli migrate
check "posteulen-cli check nach Wiederherstellung" posteulen-cli check
systemctl start posteulen
sleep 2
check "Wiederhergestellte Daten da" has_marker
has_account_support && check "Konto nach Wiederherstellung" account login
has_letter_support && check "Brief nach Wiederherstellung für beide lesbar" letters letters-check --delivered

echo "── 7. Totalausfall: neuer Server, Wiederherstellung nach README.md"
# Gerettet ist nur, was die readme außerhalb des Servers zu sichern verlangt.
rescue=/root/rettung
rm -rf "$rescue" && install -d -m 0700 "$rescue"
cp /etc/posteulen/secrets.json "$rescue/posteulen-secrets.json"
cp /root/posteulen-backup-schluessel.txt "$rescue/posteulen-backup-schluessel.txt"
systemctl start posteulen-backup.service
cp "$(find /var/backups/posteulen -name '*-taeglich.sqlite.age' | sort | tail -1)" "$rescue/"
rescued_backup=$(find "$rescue" -name '*-taeglich.sqlite.age' | head -1)
cp "$(find /var/backups/posteulen -name 'posteulen-panel-*-taeglich.db.age' | sort | tail -1)" "$rescue/"
panel_before_loss=$(bots_access)
if has_tor_support; then
  cp "$(find /var/backups/posteulen -name 'posteulen-onion-*-taeglich.tar.age' | sort | tail -1)" "$rescue/"
fi
rescued_onion=$(find "$rescue" -name 'posteulen-onion-*.tar.age' | head -1)
# v1.4.1: vorher merken, ob die Version schlanke Releases kennt (danach ist /opt/posteulen weg).
lean_before_loss=0
has_lean_releases && lean_before_loss=1
# Der Server ist weg: nur der Testlauf löscht hier, nie die Skripte selbst.
systemctl stop posteulen.service posteulen-backup.timer
rm -rf /etc/posteulen /var/lib/posteulen /var/lib/posteulen-panel /var/backups/posteulen /opt/posteulen /root/posteulen-backup-schluessel.txt
# v0.9: auch die Tor-Instanz samt Schlüsseln ist weg (das Paket darf bleiben).
systemctl stop tor@posteulen >/dev/null 2>&1 || true
rm -rf /etc/tor/instances/posteulen /var/lib/tor-instances/posteulen
# Schritt 1 der readme: Geheimnis-Datei vor der Installation zurücklegen.
install -d -m 0700 /etc/posteulen
install -m 0600 "$rescue/posteulen-secrets.json" /etc/posteulen/secrets.json
# v0.9, ebenfalls Schritt 1: die Onion-Schlüssel aus der Sicherung zurücklegen.
if [[ -n $rescued_onion ]]; then
  age --decrypt --identity "$rescue/posteulen-backup-schluessel.txt" "$rescued_onion" | tar -x -C /etc/posteulen
fi
old_pub=$(sed -n 's/^# public key: //p' "$rescue/posteulen-backup-schluessel.txt")
# Schritt 2: installieren, mit dem bisherigen öffentlichen Backup-Schlüssel.
# v1.4.1: wie in der readme aus dem kleinen Startklon (nur die Deployment-Dateien, keine Bilder).
start_clone=/root/posteulen
if [[ $lean_before_loss -eq 1 ]]; then
  start_clone=/root/posteulen-klein
  rm -rf "$start_clone"
  git clone --quiet --depth=1 --filter=blob:none --sparse --branch "$v1" file:///srv/posteulen.git "$start_clone"
  git -C "$start_clone" sparse-checkout set deploy
  check "Kleiner Startklon: Deployment-Dateien da, keine Bilder" bash -c "[[ -x $start_clone/deploy/install.sh && ! -e $start_clone/images ]]"
  echo "   Startklon: $(du -sh "$start_clone" | cut -f1)"
fi
check "Neuinstallation mit geretteter Geheimnis-Datei" "$start_clone/deploy/install.sh" --domain "$DOMAIN" --test-mode --yes \
  --repo file:///srv/posteulen.git --ref "$v1" --ssh-hardening ja --backup-pubkey "$old_pub"
lean_checks "Neuinstallation"
check "Geheimnis-Datei unverändert übernommen" cmp -s "$rescue/posteulen-secrets.json" /etc/posteulen/secrets.json
check "Backup-Schlüssel ist der bisherige" test "$(cat /etc/posteulen/backup.pub)" = "$old_pub"
check "Kein neuer privater Backup-Schlüssel" test ! -e /root/posteulen-backup-schluessel.txt
# Schritt 3: Sicherung einspielen.
systemctl stop posteulen
(umask 077 && age --decrypt --identity "$rescue/posteulen-backup-schluessel.txt" --output /root/restore.sqlite "$rescued_backup")
rm -f /var/lib/posteulen/posteulen.sqlite-wal /var/lib/posteulen/posteulen.sqlite-shm
install -m 0600 -o posteulen -g posteulen /root/restore.sqlite /var/lib/posteulen/posteulen.sqlite
rm -f /root/restore.sqlite
# v3.3.5: dazu die Zugänge der Verwaltung.
check "Neuer Server hat zunächst eigene Zugänge" test "$(bots_access)" != "$panel_before_loss"
(umask 077 && age --decrypt --identity "$rescue/posteulen-backup-schluessel.txt" --output /root/panel.sqlite \
  "$(find "$rescue" -name 'posteulen-panel-*.db.age' | head -1)")
rm -f /var/lib/posteulen-panel/panel.sqlite-wal /var/lib/posteulen-panel/panel.sqlite-shm
install -m 0600 -o posteulen-panel -g posteulen-panel /root/panel.sqlite /var/lib/posteulen-panel/panel.sqlite
rm -f /root/panel.sqlite
check "posteulen-cli migrate" posteulen-cli migrate
check "Zugänge der Verwaltung wiederhergestellt" test "$(bots_access)" = "$panel_before_loss"
check "posteulen-cli check nach Neuaufbau" posteulen-cli check
systemctl start posteulen
sleep 2
check "Version $v1 antwortet" test "$(api_version)" = "${v1#v}"
check "Daten nach Neuaufbau da" has_marker
process_checks "Neuaufbau"
has_account_support && check "Konto nach Neuaufbau" account login
has_letter_support && check "Brief nach Neuaufbau für beide lesbar" letters letters-check --delivered
new_backup_readable() {
  systemctl start posteulen-backup.service || return 1
  local newest
  newest=$(find /var/backups/posteulen -name '*-taeglich.sqlite.age' | sort | tail -1)
  # In eine Datei entschlüsseln: Ein früh beendetes „head“ würde „age“ mit SIGPIPE abbrechen (pipefail).
  age --decrypt --identity "$rescue/posteulen-backup-schluessel.txt" --output /tmp/neu.sqlite "$newest" || return 1
  local header
  header=$(head -c 15 /tmp/neu.sqlite)
  rm -f /tmp/neu.sqlite
  [[ $header == 'SQLite format 3' ]]
}
check "Neue Sicherungen mit dem bisherigen Schlüssel lesbar" new_backup_readable
if [[ -n $onion_before ]]; then
  check "Neuer Server behält die Onion-Adresse" test "$(onion)" = "$onion_before"
  if [[ -n $admin_onion_before ]]; then
    check "Neuer Server behält die Onion-Adressen von Adminpanel und Kontrollzentrum" \
      test "$(onion_of admin) $(onion_of bots)" = "$admin_onion_before $bots_onion_before"
  fi
  check "Tor läuft auf dem neuen Server" tor_running
  check "Onion-Seite antwortet auf dem neuen Server" onion_local
fi
# v3.3.1: was die README außerhalb des Servers zu sichern verlangt, für den Umzug auf einen
# arm64-Server (run-vm-tests.sh holt es ab), dazu Konto-Zustand und Onion-Adressen zum Vergleich.
if [[ $export_kit == umzug ]]; then
  kit=/var/tmp/umzug
  rm -rf "$kit" && install -d -m 0700 -o debian "$kit"
  cp "$rescue"/* /root/vmtest-account.json "$kit/"
  printf '%s %s %s\n' "$(onion)" "$(onion_of admin)" "$(onion_of bots)" >"$kit/onion-hosts"
  chown -R debian "$kit"
fi
rm -rf "$rescue"

echo
echo "Ergebnis: $pass bestanden, $failed fehlgeschlagen"
[[ $failed -eq 0 ]]
