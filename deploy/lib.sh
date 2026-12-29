#!/usr/bin/env bash
# Gemeinsame Funktionen für install.sh, update.sh, configure.sh und backup.sh (SPEC 16).
# Wird per „source“ eingebunden, nie direkt ausgeführt.
# shellcheck disable=SC2034 # Die Konstanten werden von den einbindenden Skripten genutzt.

# Pfade (SPEC Anhang L.7)
readonly PE_OPT=/opt/posteulen
# v1.4.1: Bis 1.4.0 lag hier dauerhaft ein Update-Repository; es wuchs mit jedem Update (alle Tags
# und Branches, nachgeladene Bilder) und wird nach dem ersten erfolgreichen Update entfernt.
readonly PE_LEGACY_REPO=$PE_OPT/repo
readonly PE_RELEASES=$PE_OPT/releases
# v1.4.1: Neue Versionen entstehen hier (Staging), erst ein fertiger Build wird ein Release. Hier
# liegt auch das vorübergehende Repository eines Updates. Alles darunter darf weg, sobald kein
# Update läuft (SPEC 16.3).
readonly PE_STAGING=$PE_OPT/staging
readonly PE_CURRENT=$PE_OPT/current
readonly PE_STATE=$PE_OPT/state
readonly PE_DATA=/var/lib/posteulen
# Bis 3.1.1 lagen die Momentaufnahmen vor Updates im Datenverzeichnis (Altbestand, wird noch
# gelesen und nach 7 Tagen gelöscht).
readonly PE_SNAPSHOTS_LEGACY=$PE_DATA/snapshots
# v3.2.0 (Audit S-19): Momentaufnahmen vor Updates gehören root – der Dienst kann sie weder
# austauschen noch über einen Link etwas anderes zurückspielen lassen.
readonly PE_SNAPSHOTS=/var/backups/posteulen/snapshots
# v3.2.0 (Audit S-06): Ergebnisse der Root-Helfer (server-info, auto-update, blocklists, osv,
# ioc) – root gehörend, für den Dienst nur lesbar. So kann ein übernommener Dienst keine
# Entwarnung vortäuschen.
readonly PE_STATUS=/var/lib/posteulen-status
# v3.2.0 (Audit S-12): Unix-Sockets des Backends; nur Caddy (Gruppe posteulen-web) darf sie
# öffnen. Caddys Admin-API liegt als Socket in /run/caddy (nur root und caddy, Audit S-02).
readonly PE_RUN=/run/posteulen
readonly PE_WEB_GROUP=posteulen-web
readonly PE_CADDY_ADMIN_SOCKET=/run/caddy/admin.sock
readonly PE_CADDY_DROPIN=/etc/systemd/system/caddy.service.d/posteulen.conf
readonly PE_ETC=/etc/posteulen
readonly PE_SECRETS=$PE_ETC/secrets.json
readonly PE_CONF=$PE_ETC/posteulen.conf
readonly PE_SERVICE_ENV=$PE_ETC/service.env
readonly PE_LOCAL=$PE_ETC/local
readonly PE_BACKUP_PUB=$PE_ETC/backup.pub
readonly PE_BACKUPS=/var/backups/posteulen
readonly PE_USER=posteulen
# v3.3.5: Adminpanel und Bots-Kontrollzentrum laufen als eigener Dienst mit eigenem Benutzer
# (SPEC 3, 16.2). Nur er kommt an ihre Zugänge und an die Dateien, die Root-Helfer auslösen; die
# Spieldatenbank teilt er sich mit der App (Gruppe posteulen).
readonly PE_PANEL_USER=posteulen-panel
readonly PE_PANEL_UNIT=posteulen-panel.service
readonly PE_PANEL=/var/lib/posteulen-panel
readonly PE_PANEL_RUN=/run/posteulen-panel
readonly PE_NODE_MAJOR=26
readonly PE_BACKUP_DAYS=7
# v1.4.1: eigener npm-Downloadcache des Builds, nach jedem Build geleert (SPEC 16.3).
readonly PE_NPM_CACHE=/var/cache/posteulen/npm

# v0.9: Onion-Dienst (SPEC 16.5). Eigene Tor-Instanz nach Debian-Art („tor@posteulen“), damit die
# Konfiguration ganz PostEulen gehört; die Schlüssel liegen zusätzlich als maßgebliche Kopie in
# /etc/posteulen/onion (nie überschrieben, Teil der Sicherung).
readonly PE_TOR_INSTANCE=posteulen
readonly PE_TOR_UNIT=tor@posteulen.service
readonly PE_TOR_ETC=/etc/tor/instances/posteulen
readonly PE_TOR_DATA=/var/lib/tor-instances/posteulen
readonly PE_TOR_HS_DIR=$PE_TOR_DATA/onion
readonly PE_TOR_SOCKS=/run/tor-instances/posteulen/socks
readonly PE_ONION_KEYS=$PE_ETC/onion
# v3.3.5: beim Dienst der Verwaltung, unerreichbar für die App.
readonly PE_TOR_SWITCH=$PE_PANEL/tor-switch
# v3.3.4: die Schalter der Onion-Seiten von Adminpanel und Bots-Kontrollzentrum (ebenso „on“/„off“).
readonly PE_TOR_SWITCH_ADMIN=$PE_PANEL/tor-admin-switch
readonly PE_TOR_SWITCH_BOTS=$PE_PANEL/tor-bots-switch
# Liegt da, solange ein geänderter Schalter noch anzuwenden ist (vom Backend, weckt tor.sh apply).
readonly PE_TOR_APPLY=$PE_PANEL/tor-apply
# Caddy nimmt die Onion-Seite nur lokal an; Tor leitet Port 80 der Onion-Adresse hierher.
readonly PE_ONION_LISTEN_PORT=3005
# v1.4: eigene Onion-Adressen für Adminpanel und Bots-Kontrollzentrum (SPEC 16.5) – im selben
# Tor-Dienst, mit eigenen Schlüsseln (maßgebliche Kopien in /etc/posteulen/onion-admin bzw.
# onion-bots, nie überschrieben) und eigenen lokalen Caddy-Listenern.
readonly PE_TOR_HS_DIR_ADMIN=$PE_TOR_DATA/onion-admin
readonly PE_TOR_HS_DIR_BOTS=$PE_TOR_DATA/onion-bots
readonly PE_ONION_KEYS_ADMIN=$PE_ETC/onion-admin
readonly PE_ONION_KEYS_BOTS=$PE_ETC/onion-bots
readonly PE_ONION_ADMIN_LISTEN_PORT=3006
readonly PE_ONION_BOTS_LISTEN_PORT=3007
# Hinweise, die am Ende von Installation oder Update gesammelt angezeigt werden.
readonly PE_NOTICES=/run/posteulen-hinweise
# v1.4.3: Schalter der nächtlichen automatischen Updates (vom Backend aus dem Adminpanel
# geschrieben, „on“ oder „off“) und die Sperre, die Updates und Tor-Helfer teilen.
readonly PE_AUTO_UPDATE_SWITCH=$PE_PANEL/auto-update-switch
# v1.5.3: Schalter des täglichen Abgleichs mit osv.dev (vom Backend geschrieben, „on“ oder „off“).
readonly PE_OSV_SWITCH=$PE_PANEL/osv-switch
# v2.0.1: Grundzustand und Funde der täglichen Prüfung auf Einbruchsspuren – nur für root lesbar,
# damit eine übernommene App ihre Spuren nicht selbst als normal eintragen kann (SPEC 13 Punkt 13).
readonly PE_IOC_DIR=/var/lib/posteulen-ioc
# Vom Backend geschrieben: die IDs der Funde, die der Admin mit „Ist in Ordnung“ übernimmt.
readonly PE_IOC_ACCEPT=$PE_PANEL/ioc-accept
readonly PE_UPDATE_LOCK=/run/posteulen-update.lock

# Fest eingetragene Fingerabdrücke der Paketquellen-Schlüssel (geprüft am 2026-11-05).
readonly NODESOURCE_KEY_URL=https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key
readonly NODESOURCE_KEY_FPR=6F71F525282841EEDAF851B42F59B5F99B1BE0B4
readonly CADDY_KEY_URL=https://dl.cloudsmith.io/public/caddy/stable/gpg.key
readonly CADDY_KEY_FPR=65760C51EDEA2017CEA2CA15155B6D79CA56EA34

if [[ -t 1 ]]; then
  PE_BOLD=$'\e[1m' PE_RED=$'\e[31m' PE_GREEN=$'\e[32m' PE_YELLOW=$'\e[33m' PE_RESET=$'\e[0m'
else
  PE_BOLD='' PE_RED='' PE_GREEN='' PE_YELLOW='' PE_RESET=''
fi

info() { printf '%s\n' "${PE_BOLD}==>${PE_RESET} $*"; }
ok() { printf '%s\n' "${PE_GREEN}✔${PE_RESET} $*"; }
warn() { printf '%s\n' "${PE_YELLOW}Warnung:${PE_RESET} $*" >&2; }
die() {
  printf '%s\n' "${PE_RED}Fehler:${PE_RESET} $1" >&2
  if [[ $# -gt 1 ]]; then printf '%s\n' "Was tun: $2" >&2; fi
  exit 1
}

# v1.4.3: Fortschritt für Installation und Update (SPEC 16.1). Jeder Abschnitt beginnt mit einem
# Balken „Schritt x von y“ und einem verständlichen Satz; lange Befehle laufen mit busy, das im
# Terminal jede Sekunde ein Drehsymbol und die verstrichene Zeit zeigt – so sieht man auch auf
# schwachen Servern, dass noch etwas passiert. Ohne Terminal (systemd, automatische Updates)
# erscheinen nur schlichte Zeilen.
PE_STEP=0
PE_STEPS=0

# $1 = Zahl der Schritte, $2 = schon erledigte Schritte (posteulen-update gibt seine weiter).
progress_init() {
  PE_STEPS=$1
  PE_STEP=${2:-0}
}

step() {
  local total width=24 filled bar='' rest=''
  PE_STEP=$((PE_STEP + 1))
  total=$PE_STEPS
  ((PE_STEP > total)) && total=$PE_STEP
  filled=$((PE_STEP * width / total))
  printf -v bar '%*s' "$filled" ''
  printf -v rest '%*s' "$((width - filled))" ''
  printf '\n%s %s\n' "${PE_BOLD}[${bar// /█}${rest// /░}] Schritt $PE_STEP von $total:${PE_RESET}" "$*"
}

# v3.1.1: Breite des Terminals in Spalten (stty, sonst COLUMNS, sonst 80).
term_cols() {
  local size=''
  size=$(stty size 2>/dev/null </dev/tty) || size=''
  size=${size#* }
  [[ $size =~ ^[0-9]+$ ]] && ((size > 0)) || size=${COLUMNS:-}
  [[ $size =~ ^[0-9]+$ ]] && ((size > 0)) || size=80
  printf '%s' "$size"
}

# v3.1.1: eine Zeile des Drehsymbols: spin_line <Bild> <Text> <Sekunden> <Spalten>. Sie bleibt
# immer schmaler als das Terminal – eine umbrochene Zeile ließe sich mit \r nicht mehr
# überschreiben, und jede Sekunde käme eine neue dazu. Gekürzt wird nur der Text, die Zeit
# bleibt sichtbar.
spin_line() {
  local LC_ALL=C.UTF-8
  local frame=$1 text=$2 elapsed=$3 cols=$4 time room
  printf -v time '%d:%02d' $((elapsed / 60)) $((elapsed % 60))
  # „  | “ vorn, „ … m:ss“ hinten und eine freie Spalte, damit das Terminal nicht umbricht.
  room=$((cols - 4 - 3 - ${#time} - 1))
  if ((room < 1)); then
    printf '%s' "$frame"
    return
  fi
  # Gekürzt endet der Text am „…“ vor der Zeit.
  if ((${#text} > room)); then
    text=${text:0:room}
    text=${text%"${text##*[! ]}"}
  fi
  printf '  %s %s … %s' "$frame" "$text" "$time"
}

# Drehsymbol mit verstrichener Zeit, bis busy es beendet oder das Skript nicht mehr läuft.
spin() {
  local text=$1 parent=$2 start=$SECONDS i=0 line
  local -a frames=('|' '/' '-' "\\")
  while kill -0 "$parent" 2>/dev/null; do
    line=$(spin_line "${frames[i % 4]}" "$text" $((SECONDS - start)) "$(term_cols)")
    printf '\r\e[K%s' "$line"
    i=$((i + 1))
    sleep 1
  done
}

# Führt einen langen Befehl aus: busy [--show] <Text> <Befehl …>. Im Terminal steht dabei ein
# Drehsymbol mit der Zeit; die Ausgabe des Befehls erscheint, wenn er scheitert (die letzten
# 60 Zeilen) oder mit --show immer danach. Ohne Terminal läuft der Befehl wie gewohnt.
busy() {
  local show=0 text log status=0 spinner started=$SECONDS
  [[ $1 == --show ]] && { show=1; shift; }
  text=$1
  shift
  if [[ ! -t 1 ]]; then
    info "$text …"
    "$@"
    return
  fi
  log=$(mktemp)
  spin "$text" "$$" &
  spinner=$!
  "$@" >"$log" 2>&1 </dev/null || status=$?
  kill "$spinner" 2>/dev/null || true
  wait "$spinner" 2>/dev/null || true
  printf '\r\e[K'
  if ((status == 0)); then
    ok "$text ($(((SECONDS - started) / 60)):$(printf '%02d' $(((SECONDS - started) % 60))) min)"
    ((show == 1)) && cat "$log"
  else
    warn "$text – fehlgeschlagen. Die letzten Zeilen der Ausgabe:"
    tail -n 60 "$log" >&2
  fi
  rm -f "$log"
  return "$status"
}

# Großer, unübersehbarer Hinweis (z. B. Sicherung der Geheimnis-Datei).
banner() {
  local line
  printf '\n%s\n' "${PE_YELLOW}${PE_BOLD}################################################################${PE_RESET}"
  for line in "$@"; do printf '%s\n' "${PE_YELLOW}${PE_BOLD}#${PE_RESET} $line"; done
  printf '%s\n\n' "${PE_YELLOW}${PE_BOLD}################################################################${PE_RESET}"
}

# v0.9: ein Hinweis, der sofort erscheint UND am Ende gesammelt und unübersehbar wiederholt wird
# (Erreichbarkeit über www, IPv4/IPv6, Tor). Hinweise halten Installation und Update nie auf.
notice() {
  warn "$*"
  printf '%s\n' "$*" >>"$PE_NOTICES" 2>/dev/null || true
}

# Zeigt alle gesammelten Hinweise als Banner und leert die Sammlung.
show_notices() {
  [[ -s $PE_NOTICES ]] || return 0
  local -a lines=("ACHTUNG – bitte prüfen (PostEulen läuft trotzdem):" "")
  local line
  while IFS= read -r line; do lines+=("• $line"); done <"$PE_NOTICES"
  rm -f "$PE_NOTICES"
  banner "${lines[@]}"
}

require_root() {
  [[ $EUID -eq 0 ]] || die "Dieses Skript braucht root-Rechte." "Mit „sudo $0 …“ erneut aufrufen."
}

# Frage mit Ja/Nein. $1 = Frage, $2 = Vorgabe (ja|nein), $3 = Antwort aus Parameter (leer = fragen).
# Mit --yes (PE_ASSUME_YES=1) gilt „ja“; ohne Terminal und ohne --yes gilt die Vorgabe.
ask_yes_no() {
  local question=$1 default=$2 preset=${3:-} answer
  if [[ -n $preset ]]; then [[ $preset == ja ]]; return; fi
  if [[ ${PE_ASSUME_YES:-0} -eq 1 ]]; then return 0; fi
  if [[ ! -t 0 ]]; then [[ $default == ja ]]; return; fi
  read -r -p "$question [${default}] " answer
  answer=${answer:-$default}
  [[ ${answer,,} == j* || ${answer,,} == y* ]]
}

# Liest einen Wert aus /etc/posteulen/posteulen.conf, ohne die Datei auszuführen.
conf_get() {
  local key=$1 line
  [[ -f $PE_CONF ]] || return 0
  while IFS= read -r line; do
    if [[ $line =~ ^${key}=(.*)$ ]]; then
      printf '%s' "${BASH_REMATCH[1]}"
      return 0
    fi
  done <"$PE_CONF"
}

valid_domain() {
  [[ $1 =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$ && ${#1} -le 253 ]]
}

# Führt einen Befehl als Benutzer der App aus, mit der Umgebung des Dienstes.
as_service() {
  run_as "$PE_USER" "$PE_DATA" "$@"
}

# v3.3.5: ebenso als Benutzer von Adminpanel und Bots-Kontrollzentrum.
as_panel() {
  run_as "$PE_PANEL_USER" "$PE_PANEL" "$@"
}

# $1 = Benutzer, $2 = sein Verzeichnis, Rest = Befehl.
run_as() {
  local user=$1 home=$2
  shift 2
  local -a env=(POSTEULEN_ENV=production "POSTEULEN_DATA_DIR=$PE_DATA" "POSTEULEN_SECRETS_FILE=$PE_SECRETS"
    "POSTEULEN_STATUS_DIR=$PE_STATUS" "POSTEULEN_PANEL_DIR=$PE_PANEL")
  if [[ -f $PE_SERVICE_ENV ]]; then
    local line
    while IFS= read -r line; do [[ $line =~ ^POSTEULEN_[A-Z_]+=.*$ ]] && env+=("$line"); done <"$PE_SERVICE_ENV"
  fi
  # v3.2.0 (Audit S-19): Dateien des Dienstes entstehen nur für ihn lesbar – wie im Dienst selbst
  # (UMask=0077), auch wenn der Aufrufer eine weitere Umask hat.
  (
    umask 077
    runuser -u "$user" -- env -i PATH=/usr/bin:/bin HOME="$home" "${env[@]}" "$@"
  )
}

# v3.3.5: Benutzer und Verzeichnisse beider Dienste (SPEC 16.2). Das Datenverzeichnis gehört der App
# und steht über die Gruppe posteulen auch der Verwaltung offen (Set-Group-ID: neue Dateien, auch
# die von SQLite, behalten die Gruppe); in das Verzeichnis der Verwaltung kommt die App nicht.
# Beliebig oft aufrufbar.
ensure_users() {
  local name
  id -u "$PE_USER" >/dev/null 2>&1 ||
    useradd --system --home-dir "$PE_DATA" --shell /usr/sbin/nologin --user-group "$PE_USER"
  id -u "$PE_PANEL_USER" >/dev/null 2>&1 ||
    useradd --system --home-dir "$PE_PANEL" --shell /usr/sbin/nologin --user-group "$PE_PANEL_USER"
  [[ " $(id -nG "$PE_PANEL_USER") " == *" $PE_USER "* ]] || usermod --append --groups "$PE_USER" "$PE_PANEL_USER"
  install -d -m 2770 -o "$PE_USER" -g "$PE_USER" "$PE_DATA"
  install -d -m 0700 -o "$PE_PANEL_USER" -g "$PE_PANEL_USER" "$PE_PANEL"
  # Als Dienstbenutzer: root folgt im Datenverzeichnis keinen Links.
  # shellcheck disable=SC2016 # $1 und $f wertet die innere Shell aus.
  runuser -u "$PE_USER" -- sh -c 'cd "$1" || exit 1
    for f in posteulen.sqlite posteulen.sqlite-wal posteulen.sqlite-shm server-load; do
      if [ -f "$f" ] && [ ! -L "$f" ] && [ -O "$f" ]; then chmod 0660 "$f"; fi
    done' sh "$PE_DATA"
  # Bis 3.3.4 lagen die Schalter und Aufträge im Datenverzeichnis: Die Schalter ziehen einmal um
  # (Tor bleibt so auch während des Updates an oder aus), alles Alte verschwindet.
  for name in tor-switch tor-admin-switch tor-bots-switch auto-update-switch osv-switch; do
    move_switch "$name" "$PE_USER" "$PE_DATA" "$PE_PANEL_USER" "$PE_PANEL"
  done
  runuser -u "$PE_USER" -- rm -f "$PE_DATA/tor-apply" "$PE_DATA/ioc-accept" "$PE_DATA/maintenance-backup"
}

# Ein Schalter („on“ oder „off“) zieht um, wenn es ihn am Ziel noch nicht gibt.
# $1 = Name, $2/$3 = bisheriger Benutzer und Verzeichnis, $4/$5 = neuer.
move_switch() {
  local name=$1 value
  value=$(runuser -u "$2" -- head -c 8 "$3/$name" 2>/dev/null || true)
  runuser -u "$2" -- rm -f "$3/$name"
  [[ $value == on || $value == off ]] || return 0
  # shellcheck disable=SC2016 # $1 und $2 wertet die innere Shell aus.
  runuser -u "$4" -- sh -c '[ -e "$1" ] || printf "%s\n" "$2" >"$1"' sh "$5/$name" "$value"
}

# v3.3.5: beide Datenbanken auf den Stand von Release $1. Erst die der Verwaltung: Sie übernimmt
# beim ersten Mal die Zugänge aus der Spieldatenbank, deren Migration sie dort danach löscht.
migrate_databases() {
  local cli=$1/backend/src/cli.ts
  # Die Spieldatenbank gehört der App – anlegen darf sie deshalb nur ihr Benutzer.
  [[ -e $PE_DATA/posteulen.sqlite ]] || as_service node "$cli" migrate || return 1
  as_panel node "$cli" panel-migrate && as_service node "$cli" migrate
}

# Atomares Umschalten eines Symlinks.
switch_symlink() {
  local target=$1 link=$2
  ln -sfn "$target" "$link.new"
  mv -T "$link.new" "$link"
}

# v1.4.2: Tor-only-Instanz (SPEC 16.6) – keine Domain, nur die drei Onion-Seiten.
tor_only() {
  [[ $(conf_get POSTEULEN_TOR_ONLY) == 1 ]]
}

# v3.3.4: Hat der Betreiber eigene Regeln für eine Seite (admin|bots) – mehr als Kommentare?
local_rules() {
  grep -qsE '^[[:space:]]*[^#[:space:]]' "$PE_LOCAL/$1"-*.caddy
}

# v3.3.4: Antwortet eine Seite? panel_answers <web|admin|bots> <curl-Argumente …>. 2xx und 3xx sind
# in Ordnung; mit eigenen Regeln auch eine Ablehnung (4xx) – eine IP-Freigabeliste sperrt den
# Server selbst meist mit aus, und das ist kein Grund für einen Rückfall. Dann fragt die Prüfung
# das Backend direkt über seinen Socket.
panel_answers() {
  local site=$1 code
  shift
  code=$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 10 "$@" 2>/dev/null) || true
  [[ $code == [23]?? ]] && return 0
  [[ $code == 4?? ]] && local_rules "$site" || return 1
  # v3.3.5: eigener Dienst mit eigenem Verzeichnis (nach einem Rückfall auf ältere Versionen nicht).
  local socket=$PE_PANEL_RUN/$site.sock
  [[ -S $socket ]] || socket=$PE_RUN/$site.sock
  [[ -S $socket ]] || return 0
  curl --silent --fail --max-time 10 --output /dev/null --unix-socket "$socket" "http://localhost/api/health" 2>/dev/null
}

# v1.4.2: Funktionsprüfung einer Tor-only-Instanz über die lokalen Listener der Onion-Seiten –
# genau der Weg, den Tor nimmt (ohne HTTPS, deshalb ohne HSTS).
health_check_tor() {
  local onion onion_admin attempt target host port headers header health
  local -a curl_opts=(--silent --show-error --fail --max-time 10)
  onion=$(onion_host)
  onion_admin=$(onion_host "$PE_ONION_KEYS_ADMIN")
  if [[ -z $onion || -z $onion_admin ]]; then
    warn "Die Onion-Adressen fehlen – Tor ist nicht eingerichtet."
    return 1
  fi
  for attempt in $(seq 1 "$PE_HEALTH_TRIES"); do
    if curl "${curl_opts[@]}" -H "Host: $onion" "http://127.0.0.1:$PE_ONION_LISTEN_PORT/api/health" >/dev/null 2>&1 &&
      panel_answers admin -H "Host: $onion_admin" "http://127.0.0.1:$PE_ONION_ADMIN_LISTEN_PORT/api/health"; then
      break
    fi
    [[ $attempt -eq $PE_HEALTH_TRIES ]] && { warn "Health-Endpunkt antwortet nicht."; return 1; }
    sleep 2
  done
  for target in "$onion $PE_ONION_LISTEN_PORT" "$onion_admin $PE_ONION_ADMIN_LISTEN_PORT"; do
    read -r host port <<<"$target"
    local -a page_opts=("${curl_opts[@]}") headers_wanted=(content-security-policy x-content-type-options referrer-policy cross-origin-opener-policy)
    # v3.3.4: hinter eigenen Regeln kommt evtl. nur eine Ablehnung (ohne die Kopfzeilen der Seite).
    if [[ $host == "$onion_admin" ]] && local_rules admin; then
      page_opts=(--silent --show-error --max-time 10)
      headers_wanted=("${headers_wanted[@]:1}")
    fi
    headers=$(curl "${page_opts[@]}" -H "Host: $host" --dump-header - --output /dev/null "http://127.0.0.1:$port/") || { warn "http://$host/ nicht erreichbar."; return 1; }
    for header in "${headers_wanted[@]}"; do
      if ! grep -qi "^$header:" <<<"$headers"; then
        warn "Sicherheits-Header $header fehlt bei http://$host/."
        return 1
      fi
    done
  done
  health=$(curl "${curl_opts[@]}" -H "Host: $onion" "http://127.0.0.1:$PE_ONION_LISTEN_PORT/api/health") || return 1
  grep -q '"status":"ok"' <<<"$health" || { warn "Unerwartete Antwort: $health"; return 1; }
  ok "Funktionsprüfung bestanden: Onion-Seiten von App und Verwaltung, Health-Endpunkt und Sicherheits-Header."
}

# Versuche im Abstand von 2 Sekunden, bis der Health-Endpunkt antworten muss. v3.3.1: Der VM-Test
# einer emulierten arm64-VM (rund 37-mal langsamer) setzt POSTEULEN_HEALTH_TRIES höher.
PE_HEALTH_TRIES=${POSTEULEN_HEALTH_TRIES:-30}
[[ $PE_HEALTH_TRIES =~ ^[1-9][0-9]{0,3}$ ]] || PE_HEALTH_TRIES=30

# Funktionsprüfung über HTTPS (SPEC 16.2 Schritt 5). $1 = Domain, $2 = Testmodus (0|1).
# v1.4.2: Auf einer Tor-only-Instanz über die Onion-Seiten.
health_check() {
  if tor_only; then
    health_check_tor
    return
  fi
  local domain=$1 test_mode=$2 attempt host url headers
  local -a page_opts=(--silent --show-error --max-time 10 --resolve "$domain:443:127.0.0.1" --resolve "admin.$domain:443:127.0.0.1" --resolve "bots.$domain:443:127.0.0.1")
  if [[ $test_mode -eq 1 ]]; then
    local ca=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
    [[ -f $ca ]] && page_opts+=(--cacert "$ca") || page_opts+=(--insecure)
  fi
  local -a curl_opts=("${page_opts[@]}" --fail)
  for attempt in $(seq 1 "$PE_HEALTH_TRIES"); do
    if curl "${curl_opts[@]}" "https://$domain/api/health" >/dev/null 2>&1 &&
      panel_answers admin "${page_opts[@]}" "https://admin.$domain/api/health"; then
      break
    fi
    [[ $attempt -eq $PE_HEALTH_TRIES ]] && { warn "Health-Endpunkt antwortet nicht."; return 1; }
    sleep 2
  done
  for host in "$domain" "admin.$domain"; do
    url="https://$host/"
    local header
    local -a fail=(--fail) headers_wanted=(content-security-policy strict-transport-security x-content-type-options referrer-policy cross-origin-opener-policy)
    # v3.3.4: hinter eigenen Regeln kommt evtl. nur eine Ablehnung (ohne die Kopfzeilen der Seite).
    if [[ $host == "admin.$domain" ]] && local_rules admin; then
      fail=()
      headers_wanted=("${headers_wanted[@]:1}")
    fi
    headers=$(curl "${page_opts[@]}" "${fail[@]}" --dump-header - --output /dev/null "$url") || { warn "$url nicht erreichbar."; return 1; }
    for header in "${headers_wanted[@]}"; do
      if ! grep -qi "^$header:" <<<"$headers"; then
        warn "Sicherheits-Header $header fehlt bei $url."
        return 1
      fi
    done
  done
  local health
  health=$(curl "${curl_opts[@]}" "https://$domain/api/health") || return 1
  grep -q '"status":"ok"' <<<"$health" || { warn "Unerwartete Antwort: $health"; return 1; }
  ok "Funktionsprüfung bestanden: Website, Verwaltung, Health-Endpunkt und Sicherheits-Header."
  # Nur Warnungen: in einer eigenen Subshell ohne Fehlerfalle und ohne errexit, damit kein Fehler
  # darin je den Rückfall des Updates auslöst (der VM-Test fand genau das: ein Fehler in der
  # Adressabfrage startete den Rückfall in der Prozess-Substitution).
  (
    trap - ERR
    set +e
    address_check "$domain" "$test_mode"
  ) || true
  # v0.8: das Bots-Kontrollzentrum (bots.<domain>). Fehlt dort noch der DNS-Eintrag, gibt es
  # kein Zertifikat – das ist kein Grund für einen Rückfall, nur ein Hinweis.
  # Nur wenn die laufende Version das Kontrollzentrum kennt (nach einem Rückfall auf eine ältere nicht).
  if grep -q "bots.$domain" /etc/caddy/Caddyfile 2>/dev/null &&
    ! panel_answers bots "${page_opts[@]}" "https://bots.$domain/api/health"; then
    notice "https://bots.$domain antwortet (noch) nicht. Für das Bots-Kontrollzentrum braucht bots.$domain einen DNS-Eintrag (A/AAAA) auf diesen Server."
  fi
}

# v3.3.4: die Ports, auf denen sshd wirklich lauscht bzw. laut Konfiguration lauschen soll, einer
# je Zeile. Wer SSH auf einen anderen Port gelegt hat, sperrte sich sonst mit der Firewall aus.
# Berücksichtigt auch die Socket-Aktivierung (ssh.socket); ohne Ergebnis der übliche Port 22.
ssh_ports() {
  local ports
  ports=$({
    sshd -T 2>/dev/null | sed -n 's/^listenaddress //p'
    ss -Hltnp 2>/dev/null | awk '/"sshd"/ {print $4}'
    if systemctl is-active --quiet ssh.socket 2>/dev/null; then
      systemctl show -p Listen --value ssh.socket 2>/dev/null | awk '{print $1}'
    fi
  } | awk '!/^(127\.|\[::1\])/ {n = split($0, part, ":"); print part[n]}' |
    grep -E '^[1-9][0-9]{0,4}$' | sort -un) || true
  printf '%s\n' "${ports:-22}"
}

# v0.8.2: Firewall für IPv4 UND IPv6 (SPEC 16.2). Kommt später eine IPv6-Adresse dazu, muss ufw
# auch IPv6 filtern und die Ports dort öffnen – sonst scheitern Zertifikate über AAAA-Einträge.
# $1 = 1 bzw. 0: nur im Tor-Netz oder mit Domain (ohne Angabe laut posteulen.conf).
ensure_firewall() {
  local only=${1:-}
  if [[ -z $only ]]; then tor_only && only=1 || only=0; fi
  command -v ufw >/dev/null 2>&1 || return 0
  if [[ -f /etc/default/ufw ]] && grep -q '^IPV6=no' /etc/default/ufw; then
    sed -i 's/^IPV6=no/IPV6=yes/' /etc/default/ufw
    info "Firewall: IPv6 eingeschaltet."
  fi
  local rule
  local -a rules
  mapfile -t rules < <(ssh_ports | sed 's#$#/tcp#')
  # v1.4.2: Eine Tor-only-Instanz braucht keine offenen Ports außer SSH – Tor baut seine
  # Verbindungen selbst nach außen auf (SPEC 16.6).
  [[ $only == 1 ]] || rules+=(80/tcp 443/tcp 443/udp)
  for rule in "${rules[@]}"; do ufw allow "$rule" >/dev/null; done
  if ufw status | grep -q '^Status: active'; then ufw reload >/dev/null; fi
}

# Eigene öffentliche Adressen des Servers (IPv4 und IPv6, ohne temporäre IPv6-Adressen).
server_addresses() {
  ip -o addr show scope global 2>/dev/null | awk '$0 !~ / temporary/ {print $4}' | cut -d/ -f1 | sort -u
}

# v0.9: Onion-Adresse dieser Instanz aus der maßgeblichen Schlüsselkopie (leer, wenn es keine gibt).
# v1.4: mit einem Verzeichnis als Argument die Adresse von Adminpanel bzw. Kontrollzentrum.
onion_host() {
  local keys=${1:-$PE_ONION_KEYS} host
  [[ -f $keys/hostname ]] || return 0
  host=$(tr -d '[:space:]' <"$keys/hostname")
  [[ $host =~ ^[a-z2-7]{56}\.onion$ ]] && printf '%s' "$host"
  return 0
}

# v0.9: Soll Tor laufen? Ja, außer der Schalter im Adminpanel steht auf „aus“ (SPEC 16.5).
# v1.4.2: Auf einer Tor-only-Instanz immer (SPEC 16.6).
tor_wanted() {
  tor_only && return 0
  [[ $(cat "$PE_TOR_SWITCH" 2>/dev/null || true) != off ]]
}

# v3.3.4: Ist die Onion-Seite eines Panels (admin|bots) eingeschaltet? Tor-only: immer.
panel_tor_wanted() {
  tor_only && return 0
  local file=$PE_TOR_SWITCH_ADMIN
  [[ $1 == bots ]] && file=$PE_TOR_SWITCH_BOTS
  [[ $(cat "$file" 2>/dev/null || true) != off ]]
}

# v3.3.4 (Audit H-01): Caddy läuft als eigener Benutzer und muss die eigenen Regeln des Betreibers
# lesen können. Bis 3.3.3 ließ /etc/posteulen (0750 root:posteulen) ihn nicht hinein: Caddy fand
# keine Datei und überging die Regeln still. Jetzt darf jeder das Verzeichnis durchqueren, aber
# nicht auflisten; jede Datei darin hat eigene Rechte, und local/ liest nur Caddy.
ensure_local_rules() {
  local file before
  before=$(stat -c %a "$PE_ETC" 2>/dev/null || true)
  install -d -m 0711 -o root -g "$PE_USER" "$PE_ETC"
  install -d -m 0750 -o root -g caddy "$PE_LOCAL"
  [[ -f $PE_CONF ]] && chmod 0640 "$PE_CONF"
  for file in "$PE_LOCAL"/*.caddy; do
    [[ -e $file || -L $file ]] || continue
    runuser -u caddy -- test -r "$file" && continue
    if [[ -f $file && ! -L $file ]]; then
      chgrp caddy "$file"
      chmod g+r "$file"
    fi
    runuser -u caddy -- test -r "$file" ||
      die "Caddy kann $file nicht lesen – die Regeln darin wären wirkungslos." "Die Datei als gewöhnliche Datei (kein Link) in $PE_LOCAL ablegen."
  done
  if [[ $before == 750 ]] && { local_rules admin || local_rules bots || local_rules global; }; then
    notice "Die eigenen Regeln in $PE_LOCAL greifen ab jetzt wirklich (bis 3.3.3 konnte Caddy sie nicht lesen). Bitte prüfen, ob Adminpanel und Bots-Kontrollzentrum noch erreichbar sind; sonst die Datei dort anpassen und „sudo $PE_CURRENT/deploy/configure.sh“ ausführen."
  fi
}

# v0.9: Meldet den Zustand von Tor ans Adminpanel (ok|off|error|warning, bei error/warning mit
# --what/--cause/--action). Ohne laufende Datenbank oder mit älterer Version still ohne Wirkung.
tor_report() {
  local cli=$PE_CURRENT/backend/src/cli.ts
  [[ -f $cli ]] || return 0
  as_service node "$cli" tor-status "$@" >/dev/null 2>&1 || true
}

# v1.4.3: Eintrag im Fehlerprotokoll des Adminpanels (SPEC 13 Punkt 7) aus einem Root-Skript.
# Aufruf: ops_report <Komponente> <info|warning|error> <Was> <Ursache> <Was tun>. Ohne Datenbank
# oder mit einer älteren Version still ohne Wirkung.
ops_report() {
  local cli=$PE_CURRENT/backend/src/cli.ts
  [[ -f $cli ]] || return 0
  as_service node "$cli" report --component "$1" --severity "$2" --what "$3" --cause "$4" \
    --action "$5" >/dev/null 2>&1 || true
}

# v1.4.3: Schreibt stdin atomar in eine Datei unter $PE_DATA – als Dienstbenutzer, denn root fasst
# dort nichts selbst an (SPEC 16.3). $1 = Dateiname.
write_state() {
  local name=$1 tmp
  # v3.2.0 (Audit S-06): als root ins Statusverzeichnis, der Dienst darf nur lesen.
  install -d -m 0750 -o root -g "$PE_USER" "$PE_STATUS"
  tmp=$(mktemp "$PE_STATUS/.$name.XXXXXX")
  cat >"$tmp"
  chgrp "$PE_USER" "$tmp"
  chmod 0640 "$tmp"
  mv -T "$tmp" "$PE_STATUS/$name"
}

# v3.2.0: Statusverzeichnis anlegen; Ergebnisse älterer Versionen aus dem Datenverzeichnis werden
# einmalig übernommen – gelesen als Dienstbenutzer (root folgt dort keinem Link), danach entfernt.
ensure_status_dir() {
  local name
  install -d -m 0750 -o root -g "$PE_USER" "$PE_STATUS"
  for name in server-info auto-update blocklists osv ioc; do
    [[ -f $PE_DATA/$name ]] || continue
    [[ -e $PE_STATUS/$name ]] || runuser -u "$PE_USER" -- head -c 65536 "$PE_DATA/$name" | write_state "$name"
    runuser -u "$PE_USER" -- rm -f "$PE_DATA/$name"
  done
}

# Die Ergänzung für caddy.service (auch die Prüfung auf Einbruchsspuren vergleicht mit ihr).
caddy_dropin_text() {
  cat <<EOF_DROPIN
# Von PostEulen (v3.2.0, SPEC 6, 16.2). Wird bei jeder Konfiguration neu geschrieben.
[Service]
SupplementaryGroups=$PE_WEB_GROUP
RuntimeDirectory=caddy
RuntimeDirectoryMode=0700
ExecReload=
ExecReload=/bin/sh -c 'caddy reload --config /etc/caddy/Caddyfile --force --address unix/$PE_CADDY_ADMIN_SOCKET || caddy reload --config /etc/caddy/Caddyfile --force --address localhost:2019'
EOF_DROPIN
}

# v3.2.0 (Audit S-02, S-12): Caddy erreicht die Sockets des Backends über die Gruppe
# posteulen-web und hat seine Admin-API nur als Socket in /run/caddy (0700, Benutzer caddy).
# Das Neuladen versucht zuerst den Socket und dann die alte Adresse localhost:2019 – so klappt
# es auch nach einem Rückfall auf eine ältere Version, deren Caddyfile den Socket nicht kennt.
# Gibt 0 zurück, wenn sich die Einstellungen von Caddy geändert haben (dann Neustart nötig).
ensure_caddy_isolation() {
  local new
  getent group "$PE_WEB_GROUP" >/dev/null || groupadd --system "$PE_WEB_GROUP"
  install -d -m 0755 "${PE_CADDY_DROPIN%/*}"
  new=$(mktemp)
  caddy_dropin_text >"$new"
  if cmp -s "$new" "$PE_CADDY_DROPIN"; then
    rm -f "$new"
    return 1
  fi
  install -m 0644 "$new" "$PE_CADDY_DROPIN"
  rm -f "$new"
  systemctl daemon-reload
  return 0
}

# v3.2.0 (Audit S-08): Bei sshd gilt der erste Wert – eine Datei wie 50-cloud-init.conf ging der
# alten 50-posteulen.conf voraus und ließ Passwörter weiter zu. Die Härtung heißt deshalb
# 00-posteulen.conf (vor allen anderen), und ihre Wirkung wird mit „sshd -T“ geprüft.
readonly PE_SSHD_CONF=/etc/ssh/sshd_config.d/00-posteulen.conf
readonly PE_SSHD_CONF_LEGACY=/etc/ssh/sshd_config.d/50-posteulen.conf

ssh_hardening_text() {
  printf '# Von PostEulen: SSH nur mit Schlüssel (SPEC 16.1).\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n'
}

# Wirkt die Härtung? (Ausgabe von „sshd -T“: Kleinbuchstaben.)
ssh_hardening_effective() {
  local effective
  effective=$(sshd -T 2>/dev/null) || return 1
  grep -qx 'passwordauthentication no' <<<"$effective" &&
    grep -qx 'kbdinteractiveauthentication no' <<<"$effective" &&
    grep -Eqx 'permitrootlogin (prohibit-password|without-password|no)' <<<"$effective"
}

# Schreibt die Härtung (oder zieht die alte Datei um), prüft sie und lädt sshd neu. Hinweis, wenn
# eine andere Einstellung sie trotzdem aushebelt.
apply_ssh_hardening() {
  [[ -f $PE_SSHD_CONF_LEGACY ]] && rm -f "$PE_SSHD_CONF_LEGACY"
  ssh_hardening_text >"$PE_SSHD_CONF"
  chmod 0644 "$PE_SSHD_CONF"
  if ! sshd -t 2>/dev/null; then
    rm -f "$PE_SSHD_CONF"
    warn "SSH-Konfiguration ungültig – Änderung zurückgenommen."
    return 1
  fi
  systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || true
  if ! ssh_hardening_effective; then
    notice "SSH nimmt trotz Härtung noch Passwörter an." \
      "Eine Einstellung in /etc/ssh/sshd_config oder einem Match-Block hebt $PE_SSHD_CONF auf." \
      "Mit „sudo sshd -T | grep -i -e password -e kbdinteractive -e permitroot“ prüfen und die Stelle entfernen."
    return 1
  fi
  return 0
}

# v3.3.1: Schutz gegen Zugriffe beim Serveranbieter (SPEC 6, 16.2). Über den QEMU-Gastagenten
# kann der Hypervisor im laufenden Server Befehle ausführen, Dateien lesen und Passwörter setzen;
# cloud-init übernähme bei jedem Start Einstellungen und SSH-Schlüssel aus der Metadatenquelle
# des Anbieters. Beides braucht PostEulen nach der Ersteinrichtung nicht.
readonly PE_GUEST_AGENT_PKG=qemu-guest-agent
readonly PE_GUEST_AGENT_UNIT=qemu-guest-agent.service
readonly PE_CLOUD_INIT_OFF=/etc/cloud/cloud-init.disabled

guest_agent_installed() {
  [[ $(dpkg-query -W -f='${db:Status-Status}' "$PE_GUEST_AGENT_PKG" 2>/dev/null) == installed ]]
}

# Entfernt den Gastagenten und sperrt seine Unit (eine spätere Paketinstallation startet ihn so
# nicht), schaltet cloud-init ab – jeweils nur, wo es das gibt (ein Raspberry Pi oder ein
# eigener Rechner hat meist beides nicht; dann geschieht nichts). Idempotent, bei jeder
# Installation und jedem Update. Die von cloud-init beim ersten Start geschriebene
# Netzkonfiguration bleibt. Ein Fehler hält nichts auf, er erscheint als Hinweis.
hoster_protection() {
  if guest_agent_installed; then
    if DEBIAN_FRONTEND=noninteractive apt-get purge -y -qq "$PE_GUEST_AGENT_PKG" >/dev/null 2>&1; then
      ok "QEMU-Gastagent entfernt (darüber könnte der Serveranbieter im Server Befehle ausführen)."
    else
      notice "Der QEMU-Gastagent ließ sich nicht entfernen." \
        "Von Hand: „sudo apt-get purge qemu-guest-agent“."
    fi
  fi
  if [[ ! -L /etc/systemd/system/$PE_GUEST_AGENT_UNIT ]] && command -v systemctl >/dev/null 2>&1; then
    systemctl mask "$PE_GUEST_AGENT_UNIT" >/dev/null 2>&1 || true
  fi
  if [[ -d /etc/cloud && ! -e $PE_CLOUD_INIT_OFF ]]; then
    printf '%s\n' "# Von PostEulen: cloud-init nach der Ersteinrichtung abgeschaltet (SPEC 16.2)." \
      "# Löschen schaltet es wieder ein (z. B. vor einem Umzug oder einer Vergrößerung der Festplatte)." \
      >"$PE_CLOUD_INIT_OFF"
    chmod 0644 "$PE_CLOUD_INIT_OFF"
    ok "cloud-init abgeschaltet (übernimmt keine Einstellungen des Serveranbieters mehr)."
  fi
}

# v3.2.0 (Audit S-17): eine Adresse ohne Zugangsdaten (https://nutzer:token@host → https://***@host).
redact_url() {
  sed -E 's#(://)[^/@]*@#\1***@#' <<<"$1"
}

# v0.9: Soll www.<Domain> per Weiterleitung bedient werden? Ja im Testmodus; sonst nur, wenn
# www im DNS auf eine Adresse dieses Servers zeigt (sonst gäbe es kein Zertifikat).
www_wanted() {
  local domain=$1 test_mode=$2 address
  [[ $test_mode == 1 ]] && return 0
  for address in $(getent ahosts "www.$domain" 2>/dev/null | awk '{print $1}' | sort -u); do
    server_addresses | grep -qxF "$address" && return 0
  done
  return 1
}

# Öffentlich erreichbare Adresse? (Private IPv4-Netze und IPv6-ULA zählen nicht – ein Server hinter
# NAT oder mit internem IPv6 braucht dafür keinen DNS-Eintrag.)
is_public_address() {
  case $1 in
    10.* | 192.168.* | 127.* | 169.254.*) return 1 ;;
    172.1[6-9].* | 172.2[0-9].* | 172.3[01].*) return 1 ;;
    100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*) return 1 ;;
    [fF][cCdD]*:* | ::1) return 1 ;;
  esac
  return 0
}

# v0.8.2: Jeder Hostname über jede eigene Adresse (SPEC 16.2): DNS-Einträge (A/AAAA) gegen die
# Adressen des Servers abgleichen und je Adresse prüfen, ob HTTPS mit gültigem Zertifikat
# antwortet. Fehlende Zertifikate stößt ein Neuladen von Caddy an. Nur Hinweise – DNS liegt
# außerhalb des Servers und ist kein Grund für einen Rückfall. $1 = Domain, $2 = Testmodus.
# v0.9: auch www.<Domain> (Weiterleitung, sofern im DNS eingetragen) und die Frage, ob jeder
# Hostname über IPv4 UND IPv6 erreichbar ist, wenn der Server beides hat. Probleme erscheinen am
# Ende von Installation und Update noch einmal gesammelt (notice).
address_check() {
  local domain=$1 test_mode=$2 host address resolved problems=0 attempt reloaded=0
  local -a hosts=("$domain") own_addresses ca_opts=() public_v4=() public_v6=()
  local caddyfile=/etc/caddy/Caddyfile
  grep -q "^www\.$domain {" "$caddyfile" 2>/dev/null && hosts+=("www.$domain")
  hosts+=("admin.$domain")
  grep -q "bots.$domain" "$caddyfile" 2>/dev/null && hosts+=("bots.$domain")
  # Nur Zeilen, die wie IPv4- oder IPv6-Adressen aussehen.
  mapfile -t own_addresses < <(server_addresses | grep -E '^[0-9a-fA-F.:]+$' || true)
  if [[ ${#own_addresses[@]} -eq 0 ]]; then
    notice "Die Adressen dieses Servers ließen sich nicht ermitteln („ip -o addr“); die Prüfung von DNS, IPv4 und IPv6 entfällt."
    return 0
  fi
  for address in "${own_addresses[@]}"; do
    is_public_address "$address" || continue
    if [[ $address == *:* ]]; then public_v6+=("$address"); else public_v4+=("$address"); fi
  done
  if [[ $test_mode -eq 1 ]]; then
    local ca=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt
    [[ -f $ca ]] && ca_opts=(--cacert "$ca") || ca_opts=(--insecure)
  elif [[ ! " ${hosts[*]} " == *" www.$domain "* ]]; then
    resolved=$(getent ahosts "www.$domain" | awk '{print $1}' | sort -u || true)
    if [[ -z $resolved ]]; then
      info "www.$domain hat keinen DNS-Eintrag – PostEulen ist nur unter https://$domain erreichbar. Wer auch www möchte: A/AAAA-Eintrag für www.$domain auf diesen Server setzen und danach „sudo $PE_CURRENT/deploy/configure.sh“ ausführen."
    else
      notice "DNS: www.$domain zeigt auf ${resolved//$'\n'/, } – keine Adresse dieses Servers. Deshalb leitet www nicht auf https://$domain weiter. Den A- bzw. AAAA-Eintrag von www korrigieren und danach „sudo $PE_CURRENT/deploy/configure.sh“ ausführen."
    fi
  fi
  probe() {
    local target=$2 site=web
    [[ $target == *:* ]] && target="[$target]"
    [[ $1 == "admin.$domain" ]] && site='admin'
    [[ $1 == "bots.$domain" ]] && site='bots'
    panel_answers "$site" "${ca_opts[@]}" --resolve "$1:443:$target" "https://$1/api/health"
  }
  for host in "${hosts[@]}"; do
    if [[ $test_mode -eq 1 ]]; then
      # Ohne öffentliches DNS: jede eigene Adresse muss den Hostnamen ausliefern.
      resolved=$(printf '%s\n' "${own_addresses[@]}")
    else
      resolved=$(getent ahosts "$host" | awk '{print $1}' | sort -u || true)
      [[ -z $resolved ]] && { notice "DNS: $host hat keinen A/AAAA-Eintrag – über diese Adresse ist PostEulen nicht erreichbar."; problems=1; continue; }
      # v0.9: hat der Server eine öffentliche IPv4- bzw. IPv6-Adresse, soll der Name sie auch nennen.
      if [[ ${#public_v4[@]} -gt 0 ]] && ! grep -qv ':' <<<"$resolved"; then
        notice "DNS: $host hat keinen A-Eintrag (IPv4), obwohl der Server die IPv4-Adresse ${public_v4[0]} hat – Besucher ohne IPv6 erreichen $host nicht. Einen A-Eintrag auf ${public_v4[0]} anlegen."
        problems=1
      fi
      if [[ ${#public_v6[@]} -gt 0 ]] && ! grep -q ':' <<<"$resolved"; then
        notice "DNS: $host hat keinen AAAA-Eintrag (IPv6), obwohl der Server die IPv6-Adresse ${public_v6[0]} hat – über IPv6 ist $host nicht erreichbar. Einen AAAA-Eintrag auf ${public_v6[0]} anlegen (oder die IPv6-Adresse bewusst ungenutzt lassen)."
        problems=1
      fi
    fi
    for address in $resolved; do
      if ! printf '%s\n' "${own_addresses[@]}" | grep -qxF "$address"; then
        notice "DNS: $host zeigt auf $address – das ist keine Adresse dieses Servers. Den A- bzw. AAAA-Eintrag korrigieren oder entfernen; sonst schlagen Zertifikate und Verbindungen über diese Adresse fehl."
        problems=1
        continue
      fi
      for attempt in 1 2 3 4 5 6; do
        probe "$host" "$address" && break
        if [[ $reloaded -eq 0 ]]; then
          # Ein Neuladen lässt Caddy fehlende Zertifikate sofort neu anfordern.
          systemctl reload caddy >/dev/null 2>&1 || true
          reloaded=1
        fi
        sleep 10
      done
      if ! probe "$host" "$address"; then
        notice "https://$host über $address ($([[ $address == *:* ]] && echo IPv6 || echo IPv4)) antwortet nicht mit gültigem Zertifikat. Prüfen: Firewall (Ports 80 und 443 auch für IPv6), DNS-Eintrag, „journalctl -u caddy -n 50“."
        problems=1
      fi
    done
  done
  [[ $problems -eq 0 ]] && ok "Alle Hostnamen (${hosts[*]}) antworten über alle ihre Adressen (IPv4/IPv6) mit gültigem Zertifikat."
  return 0
}

# Neueste Version (Tag) im Repository $1. Nach Semantic Versioning ist eine Vorabversion älter
# als die fertige Version: v0.1.0-stufe.6 < v0.1.0 < v0.2.0-stufe.1. Gits Versionssortierung
# braucht dafür „versionsort.suffix=-“, sonst stünde v0.1.0 vor v0.1.0-stufe.6.
newest_tag() {
  git -C "$1" -c versionsort.suffix=- tag --list 'v*' --sort=-v:refname | head -n1
}

# v1.4.1: Quelle der Versionen (aus posteulen.conf; bei sehr alten Installationen die Herkunft des
# früheren Update-Repositorys). Ein lokaler Pfad wird zur file://-Adresse, damit flache Abrufe gehen.
repo_url() {
  local url
  url=$(conf_get POSTEULEN_REPO)
  [[ -n $url ]] || url=$(git -C "$PE_LEGACY_REPO" remote get-url origin 2>/dev/null || true)
  [[ $url == /* ]] && url="file://$url"
  printf '%s' "$url"
}

# v1.4.1: Legt ein leeres, vorübergehendes Repository unter $PE_STAGING an und gibt seinen Pfad
# aus. $1 = Quelle. Es enthält nie mehr als die eine Version, die gerade gebraucht wird.
temp_repo() {
  local url=$1 dir
  install -d -m 0755 "$PE_STAGING"
  dir=$(mktemp -d "$PE_STAGING/repo.XXXXXX")
  git init --quiet --bare "$dir"
  git -C "$dir" remote add origin "$url"
  printf '%s' "$dir"
}

# v1.4.1: Neueste Version (Tag) der Quelle, ohne etwas herunterzuladen (Sortierung wie newest_tag).
# $1 = vorübergehendes Repository.
# v3.2.0 (Audit S-18): die neueste Version (von höchstens zehn), deren Tag eine gültige Signatur
# hat. $1 = vorübergehendes Repository, $2 = Datei der erlaubten Signaturschlüssel.
newest_signed_tag() {
  local repo=$1 signers=$2 tag
  while IFS= read -r tag; do
    [[ $tag =~ ^v[0-9A-Za-z._-]+$ ]] || continue
    fetch_release "$repo" "$tag" light 2>/dev/null || continue
    verify_release_tag "$repo" "$tag" "$signers" >/dev/null 2>&1 || continue
    printf '%s\n' "$tag"
    return 0
  done < <(git -C "$repo" -c versionsort.suffix=- ls-remote --quiet --tags --refs --sort=-v:refname origin 'refs/tags/v*' |
    sed -n 's#^[0-9a-f]*[[:space:]]*refs/tags/##p' | head -n 10)
  return 1
}

newest_remote_tag() {
  git -C "$1" -c versionsort.suffix=- ls-remote --quiet --tags --refs --sort=-v:refname origin 'refs/tags/v*' |
    sed -n '1s#^[0-9a-f]*[[:space:]]*refs/tags/##p'
}

# v1.4.1: Holt genau eine Version flach (nur ihr Stand, keine Geschichte) ins vorübergehende
# Repository. $1 = Repository, $2 = Tag, Branch oder vollständige Commit-Kennung,
# $3 = „light“ für nur Commit, Verzeichnisse und Tag ohne Dateiinhalte (die werden bei Bedarf
# einzeln nachgeladen, z. B. CHANGELOG.md für --check). Danach findet release_commit die Version.
fetch_release() {
  local repo=$1 ref=$2 mode=${3:-full} refspec
  local -a opts=(--quiet --depth=1 --no-tags)
  [[ $mode == light ]] && opts+=(--filter=blob:none)
  if [[ -n $(git -C "$repo" ls-remote --tags --refs origin "refs/tags/$ref") ]]; then
    refspec="+refs/tags/$ref:refs/tags/$ref"
  elif [[ -n $(git -C "$repo" ls-remote --heads origin "refs/heads/$ref") ]]; then
    refspec="+refs/heads/$ref:refs/heads/$ref"
  elif [[ $ref =~ ^[0-9a-f]{40}$ ]]; then
    git -C "$repo" fetch "${opts[@]}" origin "$ref" || return 1
    return 0
  else
    return 1
  fi
  git -C "$repo" fetch "${opts[@]}" origin "$refspec"
}

# v1.4.1: Commit (12 Zeichen) einer Version direkt bei der Quelle, ohne Download (für „ist schon
# installiert?“). Leer, wenn er sich so nicht ermitteln lässt. $1 = Repository, $2 = Version.
remote_commit() {
  local repo=$1 ref=$2 line
  if [[ $ref =~ ^[0-9a-f]{40}$ ]]; then
    printf '%s' "${ref:0:12}"
    return 0
  fi
  line=$(git -C "$repo" ls-remote origin "refs/tags/$ref^{}" | head -n1)
  [[ -n $line ]] || line=$(git -C "$repo" ls-remote origin "refs/tags/$ref" "refs/heads/$ref" | head -n1)
  [[ -n $line ]] && printf '%s' "${line:0:12}"
  return 0
}

# Name des Release-Verzeichnisses einer Version: <Version>-<Commit>.
release_name() {
  printf '%s-%s' "$(tr -c 'A-Za-z0-9._-' '_' <<<"$1" | sed 's/_$//')" "$2"
}

# v1.0: Ist Version $1 älter als Version $2? Nach Semantic Versioning: Zahlen zählen als Zahlen,
# und eine Vorabversion (1.0.0-stufe.6) ist älter als die fertige Version (1.0.0).
version_older() {
  local a=$1 b=$2 first
  [[ $a == "$b" ]] && return 1
  if [[ ${a%%-*} == "${b%%-*}" ]]; then
    # Gleiche Hauptnummer: Die Version ohne Zusatz ist die neuere; sonst entscheiden die Zusätze.
    [[ $a != *-* ]] && return 1
    [[ $b != *-* ]] && return 0
  fi
  first=$(printf '%s\n%s\n' "$a" "$b" | sort -V | head -n1)
  [[ $first == "$a" ]]
}

# Prüft die Signatur eines Release-Tags (SPEC 16.3, seit v0.6.1 Standard).
# $1 = Repository, $2 = Tag-Name, $3 = allowed_signers-Datei. Erfolg nur für ein annotiertes,
# gültig signiertes Tag, dessen eingetragener Name zum Ref passt (sonst ließe sich ein altes,
# echt signiertes Tag unter neuem Namen unterschieben). Gibt die Prüfmeldung von git aus.
verify_release_tag() {
  local repo=$1 tag=$2 signers name output
  # Absolut, denn git -C wechselt das Verzeichnis.
  signers=$(readlink -f "$3") && [[ -f $signers ]] || return 1
  git -C "$repo" rev-parse --quiet --verify "refs/tags/$tag" >/dev/null || return 1
  [[ $(git -C "$repo" cat-file -t "refs/tags/$tag") == tag ]] || return 1
  name=$(git -C "$repo" cat-file tag "refs/tags/$tag" | sed -n 's/^tag //p' | head -n1)
  [[ $name == "$tag" ]] || return 1
  output=$(git -C "$repo" -c gpg.format=ssh -c "gpg.ssh.allowedSignersFile=$signers" \
    verify-tag "refs/tags/$tag" 2>&1) || return 1
  grep -m1 '^Good ' <<<"$output" || printf 'gültig\n'
}

# Commit eines Tags oder einer Commit-Angabe; Tags haben Vorrang vor gleichnamigen Branches.
release_commit() {
  local repo=$1 ref=$2
  if git -C "$repo" rev-parse --quiet --verify "refs/tags/$ref" >/dev/null; then
    git -C "$repo" rev-parse --short=12 "refs/tags/$ref^{commit}"
  else
    git -C "$repo" rev-parse --short=12 "$ref^{commit}"
  fi
}

# Versionsnummer eines Release-Verzeichnisses (aus shared/src/version.ts).
release_version() {
  sed -n "s/^export const VERSION = '\(.*\)';$/\1/p" "$1/shared/src/version.ts"
}

# v1.4.1: Ist das Release fertig gebaut (alle drei Oberflächen da)?
release_built() {
  [[ -f $1/web/dist/index.html && -f $1/admin/dist/index.html && -f $1/bots/dist/index.html ]]
}

# v1.4.1: Entfernt aus einem fertig gebauten Release, was nur der Build brauchte: die Bildquellen
# (images/, rund 2,6 GB) und die daraus erzeugten Zwischenbilder (web/src/generated/owl-images/),
# dazu die Berichte externer Audits (audits/), die nur ins Repository gehören.
# Die WebP-Bilder für die Website liegen danach nur noch in web/dist. Backend, Migrationen, Shared,
# Produktionsabhängigkeiten und die drei dist-Verzeichnisse bleiben. Ein nicht fertig gebautes
# Verzeichnis bleibt unangetastet (es braucht die Quellen noch).
trim_release() {
  local dir=$1
  release_built "$dir" || return 0
  rm -rf "$dir/images" "$dir/web/src/generated/owl-images" "$dir/audits"
}

# v1.4.1: Räumt vor und nach einem Build auf (SPEC 16.3): Es bleiben nur das aktive und das
# unmittelbar vorige Release (Rückfall) sowie die als Argumente genannten Verzeichnisse; beide
# sind ausdrücklich geschützt. Alles andere unter releases/ wird gelöscht, die verbleibenden
# Releases werden verkleinert (trim_release). Nur unter der Update-Sperre aufrufen.
# shellcheck disable=SC2120 # Die Argumente sind optional.
prune_releases() {
  local current previous dir keep protected
  current=$(readlink -f "$PE_CURRENT" 2>/dev/null || true)
  previous=$(cat "$PE_STATE/previous-release" 2>/dev/null || true)
  [[ -d $PE_RELEASES ]] || return 0
  for dir in "$PE_RELEASES"/*; do
    [[ -d $dir ]] || continue
    keep=0
    [[ $dir == "$current" || $dir == "$previous" ]] && keep=1
    for protected in "$@"; do [[ $dir == "$protected" ]] && keep=1; done
    if [[ $keep -eq 1 ]]; then
      trim_release "$dir"
    else
      info "Entferne altes Release $(basename "$dir") …"
      rm -rf "$dir"
    fi
  done
}

# v1.4.1: Verwaiste Staging-Verzeichnisse (abgebrochene Builds, vorübergehende Repositorys)
# entfernen. $1 = ein Verzeichnis darunter, das bleiben soll (das gerade laufende Update).
# shellcheck disable=SC2120 # Das Argument ist optional.
clean_staging() {
  local keep=${1:-} dir
  [[ -d $PE_STAGING ]] || return 0
  for dir in "$PE_STAGING"/* "$PE_STAGING"/.[!.]*; do
    [[ -e $dir && $dir != "$keep" ]] || continue
    rm -rf "$dir"
  done
}

# v1.4.1: Einmalige Umstellung – das dauerhafte Update-Repository der Versionen bis 1.4.0 (bei
# lange laufenden Servern mehrere GB) wird nicht mehr gebraucht.
remove_legacy_repo() {
  [[ -d $PE_LEGACY_REPO ]] || return 0
  info "Entferne das frühere Update-Repository $PE_LEGACY_REPO (Updates holen seit 1.4.1 nur noch die eine benötigte Version) …"
  rm -rf "$PE_LEGACY_REPO"
}

# Baut ein Release-Verzeichnis (während der alte Stand weiterläuft, SPEC 16.3).
# v1.4.1: mit eigenem npm-Downloadcache, der danach immer geleert wird, und anschließend
# verkleinert (trim_release).
build_release() {
  local dir=$1 status=0
  info "Baue $(release_version "$dir") in $dir …"
  rm -rf "$PE_NPM_CACHE"
  install -d -m 0700 "$PE_NPM_CACHE"
  (
    cd "$dir"
    export HOME=/root npm_config_update_notifier=false npm_config_cache=$PE_NPM_CACHE
    # v0.7: minimal fontconfig configuration – a fresh Debian 13 has none, and the image
    # library printed "Fontconfig error: Cannot load default config file" (harmless).
    if [ -f deploy/fontconfig/fonts.conf ]; then
      export FONTCONFIG_FILE="$PWD/deploy/fontconfig/fonts.conf"
    fi
    # v1.4.3: mit Fortschrittsanzeige (busy); && statt set -e, das in „… || status=1“ nicht greift.
    busy 'Lade die Bausteine (npm ci)' npm ci --ignore-scripts --no-audit --no-fund --loglevel=error &&
      busy 'Baue App, Adminpanel und Kontrollzentrum – auf schwachen Servern bis zu 30 Minuten' \
        npm run build --silent &&
      busy 'Räume die Bausteine auf' npm prune --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error
  ) || status=1
  rm -rf "$PE_NPM_CACHE"
  [[ $status -eq 0 ]] || return 1
  release_built "$dir" || { warn "Der Build hat nicht alle drei Oberflächen erzeugt."; return 1; }
  trim_release "$dir"
  chmod -R u=rwX,go=rX "$dir"
}
