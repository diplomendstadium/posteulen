#!/usr/bin/env bash
# PostEulen – Angaben für „Server der Instanz“ im Adminpanel (v1.4.3, SPEC 13 Punkt 13).
#
#   server-check.sh updates     stündlich (posteulen-check.timer): Laufzeit, wartende Updates von
#                               Debian (apt) und PostEulen, ob Debian einen Neustart verlangt
#   server-check.sh blocklists  täglich (posteulen-blocklists.timer): stehen Domain oder Adressen
#                               des Servers auf großen öffentlichen Blocklisten? Nicht bei Tor-only.
#   server-check.sh osv         täglich (posteulen-osv.timer, v1.5.3): haben die npm-Pakete der
#                               installierten Version bekannte Sicherheitslücken (osv.dev)? osv.dev
#                               erfährt dabei nur Paketnamen und Versionen, nichts über Nutzer.
#   server-check.sh ioc         täglich (posteulen-ioc.timer, v2.0.1): Spuren eines Einbruchs –
#                               neue offene Ports, Programme aus temporären Ordnern, neue Konten,
#                               geänderte SSH- und sudo-Zugänge, fremde Autostarts, veränderte
#                               Dateien im Release und in Debian-Paketen. Nur lokal, ohne Netz.
#   server-check.sh ioc-accept  nach „Ist in Ordnung“ im Adminpanel (posteulen-ioc-accept.path):
#                               übernimmt die bestätigten Funde in den Grundzustand.
#   server-check.sh ioc-list    „sudo posteulen-cli ioc“ (v3.3.4): offene Funde und alle bisherigen
#                               Übernahmen, gelesen aus Dateien, an die nur root kommt.
#
# Die Ergebnisse landen als kleine Dateien im Datenverzeichnis (server-info, blocklists), die das
# Backend nur liest. Der Hauptdienst selbst fragt weder apt noch das Netz.
set -euo pipefail
SELF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=deploy/lib.sh
source "$SELF_DIR/lib.sh"

now() { printf '%(%s)T' -1; }

# ── Stündlich: Laufzeit und wartende Updates ────────────────────────────────────────────────
check_updates() {
  # Läuft gerade ein Update (oder der Tor-Helfer), kommt die nächste Stunde dran.
  exec 9>"$PE_UPDATE_LOCK"
  flock -n 9 || exit 0
  local uptime boot apt_ok=0 apt_updates=0 reboot=0 latest='' url
  read -r uptime _ </proc/uptime
  boot=$(($(now) - ${uptime%.*}))
  if timeout 600 apt-get update -qq -o DPkg::Lock::Timeout=120 >/dev/null 2>&1; then
    apt_ok=1
    apt_updates=$(apt-get -s -o Debug::NoLocking=1 full-upgrade 2>/dev/null | grep -c '^Inst ' || true)
  fi
  [[ -f /run/reboot-required ]] && reboot=1
  # Zuerst nur die Namen der Versionen (ls-remote, ohne Download). v3.3.4 (Audit M-01): Ist die
  # neueste nicht die installierte, zählt die neueste mit gültiger Signatur – das Adminpanel bietet
  # sonst eine Version an, die posteulen-update danach ablehnt.
  url=$(repo_url)
  if [[ -n $url ]]; then
    latest=$(timeout 120 git -c versionsort.suffix=- ls-remote --quiet --tags --refs --sort=-v:refname \
      "$url" 'refs/tags/v*' 2>/dev/null | sed -n '1s#^[0-9a-f]*[[:space:]]*refs/tags/##p' || true)
    if [[ -n $latest && $latest != "v$(release_version "$(readlink -f "$PE_CURRENT")")" ]]; then
      local meta
      meta=$(temp_repo "$url")
      latest=$(GIT_HTTP_LOW_SPEED_LIMIT=1000 GIT_HTTP_LOW_SPEED_TIME=60 \
        newest_signed_tag "$meta" "$PE_CURRENT/deploy/allowed_signers" || true)
      rm -rf "$meta"
    fi
  fi
  printf 'checked_at=%s\nboot_at=%s\napt_ok=%s\napt_updates=%s\nreboot_required=%s\nposteulen_latest=%s\n' \
    "$(now)" "$boot" "$apt_ok" "${apt_updates:-0}" "$reboot" "$latest" | write_state server-info
}

# ── Täglich: öffentliche Blocklisten ──────────────────────────────────────────────────────

# Erste IPv4-Antwort auf einen Namen (leer: gibt es nicht).
dns_answer() {
  timeout 10 getent ahostsv4 "$1" 2>/dev/null | awk 'NR == 1 {print $1}' || true
}

# Antwort einer DNS-Blockliste: listed (127.x), clean (keine Antwort) oder unknown (die Liste
# lehnt die Abfrage ab – oft bei großen öffentlichen Resolvern – oder der Resolver leitet um).
dnsbl_state() {
  local answer
  answer=$(dns_answer "$1")
  case $answer in
    '') printf clean ;;
    127.0.0.1 | 127.255.255.*) printf unknown ;;
    127.*) printf listed ;;
    *) printf unknown ;;
  esac
}

ipv4_reverse() {
  local a b c d
  IFS=. read -r a b c d <<<"$1"
  printf '%s.%s.%s.%s' "$d" "$c" "$b" "$a"
}

# Umgedrehte Halbbytes einer IPv6-Adresse für DNS-Blocklisten (RFC 5782).
ipv6_reverse() {
  local addr=${1,,} left right part hex='' out='' i
  local -a head=() tail=() groups=()
  if [[ $addr == *::* ]]; then
    left=${addr%%::*} right=${addr#*::}
    [[ -n $left ]] && IFS=: read -r -a head <<<"$left"
    [[ -n $right ]] && IFS=: read -r -a tail <<<"$right"
    groups=("${head[@]}")
    for ((i = ${#head[@]} + ${#tail[@]}; i < 8; i++)); do groups+=(0); done
    groups+=("${tail[@]}")
  else
    IFS=: read -r -a groups <<<"$addr"
  fi
  ((${#groups[@]} == 8)) || return 1
  for part in "${groups[@]}"; do
    [[ $part =~ ^[0-9a-f]{1,4}$ ]] || return 1
    printf -v part '%04x' "0x$part"
    hex+=$part
  done
  for ((i = 31; i >= 0; i--)); do out+="${hex:i:1}."; done
  printf '%s' "${out%.}"
}

# Eine Domain und ihre übergeordneten Domains (ohne die Endung allein): a.b.de → a.b.de b.de
domain_and_parents() {
  local name=$1
  while [[ $name == *.*.* ]]; do
    printf '%s\n' "$name"
    name=${name#*.}
  done
  printf '%s\n' "$name"
}

results=''
listed=()
result() { results+="result $1 $2 $3"$'\n'; [[ $3 == listed ]] && listed+=("$1 $2"); return 0; }

# Name und Webseite einer Liste für das Fehlerprotokoll.
list_label() {
  case $1 in
    zen.spamhaus.org) printf 'Spamhaus ZEN (check.spamhaus.org)' ;;
    dbl.spamhaus.org) printf 'Spamhaus DBL (check.spamhaus.org)' ;;
    bl.spamcop.net) printf 'SpamCop (www.spamcop.net)' ;;
    dnsbl-1.uceprotect.net) printf 'UCEPROTECT Level 1 (www.uceprotect.net)' ;;
    psbl.surriel.com) printf 'PSBL (psbl.org)' ;;
    bl.mailspike.net) printf 'Mailspike (mailspike.org)' ;;
    multi.surbl.org) printf 'SURBL (surbl.org)' ;;
    multi.uribl.com) printf 'URIBL (uribl.com)' ;;
    stevenblack) printf 'StevenBlack Hosts (github.com/StevenBlack/hosts)' ;;
    hagezi-pro) printf 'HaGeZi Pro (github.com/hagezi/dns-blocklists)' ;;
    oisd-big) printf 'OISD big (oisd.nl)' ;;
    *) printf '%s' "$1" ;;
  esac
}

# Adressen gegen eine DNS-Blockliste. $1 = Liste, $2 = nur IPv4 (1) oder auch IPv6 (0), Rest = Adressen.
check_ip_list() {
  local list=$1 v4_only=$2 address name state
  shift 2
  # Prüfpunkt 127.0.0.2 steht auf jeder dieser Listen – sonst ist sie von hier aus nicht nutzbar.
  if [[ $(dnsbl_state "2.0.0.127.$list") != listed ]]; then
    for address in "$@"; do result "$list" "$address" unknown; done
    return 0
  fi
  for address in "$@"; do
    if [[ $address == *:* ]]; then
      [[ $v4_only == 1 ]] && continue
      name=$(ipv6_reverse "$address") || continue
    else
      name=$(ipv4_reverse "$address")
    fi
    state=$(dnsbl_state "$name.$list")
    result "$list" "$address" "$state"
  done
}

# Domain gegen eine DNS-Blockliste für Domains. $1 = Liste, $2 = Prüfname, Rest = Domains.
check_domain_list() {
  local list=$1 test_name=$2 name
  shift 2
  if [[ $(dnsbl_state "$test_name.$list") != listed ]]; then
    for name in "$@"; do result "$list" "$name" unknown; done
    return 0
  fi
  for name in "$@"; do result "$list" "$name" "$(dnsbl_state "$name.$list")"; done
}

# Domain gegen eine herunterladbare Werbe-/Tracking-Liste. $1 = Liste, $2 = Adresse,
# $3 = Format (hosts: „0.0.0.0 name“, domains: ein Name je Zeile), $4 = Domain, Rest = Namen.
check_download_list() {
  local list=$1 url=$2 format=$3 domain=$4 file names found=0 name
  shift 4
  file=$(mktemp -d "${TMPDIR:-/tmp}/blocklist.XXXXXX")
  if ! curl -fsS --max-time 300 --max-filesize 104857600 -o "$file/raw" "$url" 2>/dev/null; then
    rm -rf "$file"
    result "$list" "$domain" unknown
    return 0
  fi
  if [[ $format == hosts ]]; then
    awk '$1 == "0.0.0.0" || $1 == "127.0.0.1" {print tolower($2)}' "$file/raw" >"$file/names"
  else
    awk '!/^[[:space:]]*[#!]/ && NF {n = tolower($1); sub(/^\*\./, "", n); sub(/^\|\|/, "", n); sub(/\^.*$/, "", n); print n}' \
      "$file/raw" >"$file/names"
  fi
  rm -f "$file/raw"
  names=$(wc -l <"$file/names")
  if ((names < 1000)); then
    rm -rf "$file"
    result "$list" "$domain" unknown
    return 0
  fi
  for name in "$@"; do
    if grep -qxF "$name" "$file/names"; then
      result "$list" "$name" listed
      found=1
    fi
  done
  ((found == 1)) || result "$list" "$domain" clean
  rm -rf "$file"
}

check_blocklists() {
  local domain address entry list target
  local -a addresses=() domains=() hosts=()
  if tor_only; then
    printf 'checked_at=%s\ntor_only=1\n' "$(now)" | write_state blocklists
    return 0
  fi
  domain=$(conf_get POSTEULEN_DOMAIN)
  valid_domain "$domain" || die "Keine gültige Domain in $PE_CONF."
  for address in $(server_addresses | grep -E '^[0-9a-fA-F.:]+$' || true); do
    is_public_address "$address" && addresses+=("$address")
  done
  mapfile -t domains < <(domain_and_parents "$domain")
  hosts=("$domain" "www.$domain" "admin.$domain" "bots.$domain" "${domains[@]:1}")

  check_ip_list zen.spamhaus.org 0 "${addresses[@]}"
  check_ip_list bl.spamcop.net 1 "${addresses[@]}"
  check_ip_list dnsbl-1.uceprotect.net 1 "${addresses[@]}"
  check_ip_list psbl.surriel.com 1 "${addresses[@]}"
  check_ip_list bl.mailspike.net 1 "${addresses[@]}"
  check_domain_list dbl.spamhaus.org dbltest.com "${domains[@]}"
  check_domain_list multi.surbl.org test.surbl.org "${domains[@]}"
  check_domain_list multi.uribl.com test.uribl.com "${domains[@]}"
  check_download_list stevenblack https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts hosts "$domain" "${hosts[@]}"
  check_download_list hagezi-pro https://raw.githubusercontent.com/hagezi/dns-blocklists/main/wildcard/pro-onlydomains.txt domains "$domain" "${hosts[@]}"
  check_download_list oisd-big https://big.oisd.nl/domainswild2 domains "$domain" "${hosts[@]}"

  printf 'checked_at=%s\n%s' "$(now)" "$results" | write_state blocklists
  for entry in "${listed[@]}"; do
    list=${entry%% *} target=${entry#* }
    ops_report Blocklisten warning "$target steht auf der Blockliste $(list_label "$list")." \
      "Tägliche Prüfung der öffentlichen Blocklisten für Spam, Werbung und Tracking." \
      "Auf der Seite der Liste nachsehen, warum, und die Löschung beantragen. Solange der Eintrag besteht, können manche Netze, Mailfilter oder Werbeblocker die Instanz sperren."
  done
}

# ── Täglich: bekannte Sicherheitslücken (osv.dev) ─────────────────────────────────────────

readonly OSV_URL=https://api.osv.dev/v1/querybatch

# Schickt die Anfrage $1 an die Adresse $3 und legt die Antwort in $2 ab.
osv_post() {
  timeout 150 curl --silent --show-error --fail --proto '=https' --tlsv1.2 --max-time 120 \
    --header 'Content-Type: application/json' --data-binary "@$1" --output "$2" "$3"
}

# Fragt osv.dev nach den npm-Paketen der installierten Version (ohne Entwicklungswerkzeuge) und
# schreibt das Ergebnis nach $PE_STATUS/osv. Abgeschaltet im Adminpanel: „state=off“ („nicht
# geprüft“). Ein Fehler ist nie eine Entwarnung: „state=failed“ und ein Eintrag im
# Fehlerprotokoll. Neue Funde (nicht schon beim letzten Abgleich gemeldet) kommen einzeln ins
# Fehlerprotokoll. Die Argumente sind nur für Tests: $1 = Release (Standard: das aktive),
# $2 = Adresse, $3 = bisheriges Ergebnis, $4 = Schalter.
# shellcheck disable=SC2120 # Die Argumente sind optional (Tests).
check_osv() {
  local release=${1:-$PE_CURRENT} url=${2:-$OSV_URL} state=${3:-$PE_STATUS/osv}
  local switch=${4:-$PE_OSV_SWITCH} tmp count line id name version
  local cli=$release/backend/src/ops/osv-cli.ts lock=$release/package-lock.json
  if [[ $(cat "$switch" 2>/dev/null || true) == off ]]; then
    printf 'checked_at=%s\nstate=off\n' "$(now)" | write_state osv
    return 0
  fi
  tmp=$(mktemp -d)
  chmod 0755 "$tmp"
  if as_service node "$cli" query "$lock" >"$tmp/query.json" 2>"$tmp/error" &&
    count=$(as_service node "$cli" count "$lock" 2>>"$tmp/error") &&
    osv_post "$tmp/query.json" "$tmp/answer.json" "$url" 2>>"$tmp/error" &&
    as_service node "$cli" findings "$lock" "$tmp/answer.json" >"$tmp/findings" 2>>"$tmp/error"; then
    grep '^finding ' "$state" 2>/dev/null | sort >"$tmp/before" || true
    { printf 'checked_at=%s\nstate=ok\npackages=%s\n' "$(now)" "$count"; cat "$tmp/findings"; } |
      write_state osv
    while IFS= read -r line; do
      grep -qxF "$line" "$tmp/before" && continue
      read -r _ id name version <<<"$line"
      ops_report Sicherheitslücken warning \
        "Bekannte Sicherheitslücke $id im Paket $name $version." \
        "Täglicher Abgleich der installierten Pakete mit der öffentlichen Datenbank osv.dev." \
        "Einzelheiten unter https://osv.dev/vulnerability/$id. Abhilfe bringt eine neue Version von PostEulen (automatische Updates oder sudo posteulen-update); bis dahin prüfen, ob die Lücke diese Instanz überhaupt betrifft."
    done <"$tmp/findings"
  else
    printf 'checked_at=%s\nstate=failed\n' "$(now)" | write_state osv
    ops_report Sicherheitslücken warning \
      "Der tägliche Abgleich mit osv.dev ist fehlgeschlagen – das ist keine Entwarnung." \
      "$(head -c 300 "$tmp/error" | tr '\n' ' ')" \
      "Netzverbindung des Servers prüfen. Der Abgleich läuft morgen von selbst wieder; sofort: sudo systemctl start posteulen-osv.service"
  fi
  rm -rf "$tmp"
}

# ── Täglich: Spuren eines Einbruchs (v2.0.1) ──────────────────────────────────────────────
#
# Jede Prüfung schreibt Zeilen „<Art> <Angabe>“. Der erste Lauf hält alles als Grundzustand fest
# ($PE_IOC_DIR/baseline, nur root); danach ist jede Zeile, die nicht im Grundzustand steht, ein
# Fund. Gemeldet wird ein Fund einmal (Fehlerprotokoll und damit Admin-Info); mit „Ist in
# Ordnung“ im Adminpanel kommt er in den Grundzustand. Die Arten: port, tmp, process, account,
# access, autostart, release, system (Texte im Adminpanel).

# Eine Angabe für eine Zeile: nur druckbare Zeichen ohne Tabulator, höchstens 200 Zeichen.
ioc_clean() {
  printf '%s' "$1" | LC_ALL=C tr -c '[:print:]' '?' | head -c 200
}

# Offene Ports nach außen (nicht nur auf 127.0.0.1/::1). UDP-Ports aus dem Bereich für
# ausgehende Verbindungen zählen nicht – die wechseln bei jedem Programmstart.
ioc_ports() {
  local low=32768 high=60999
  read -r low high </proc/sys/net/ipv4/ip_local_port_range 2>/dev/null || true
  ss -H -tulnp 2>/dev/null | awk -v low="$low" -v high="$high" '{
    local = $5; proc = $7
    sub(/^users:\(\("/, "", proc); sub(/".*$/, "", proc)
    port = local; sub(/^.*:/, "", port)
    addr = local; sub(/:[^:]*$/, "", addr); gsub(/[][]/, "", addr); sub(/%.*$/, "", addr)
    if (addr ~ /^127\./ || addr == "::1" || addr ~ /^::ffff:127\./) next
    if ($1 == "udp" && port + 0 >= low && port + 0 <= high) next
    if (proc == "") proc = "?"
    print "port " $1 " " port " " proc
  }'
}

# Ausführbare Dateien in temporären Ordnern und Programme, die von dort oder nur aus dem
# Speicher (memfd) laufen – typisch für Krypto-Miner und Hintertüren.
ioc_tmp() {
  local dir file exe target
  for dir in /tmp /var/tmp /dev/shm; do
    [[ -d $dir ]] || continue
    find "$dir" -xdev -type f -perm /111 -print 2>/dev/null | head -n 100 |
      while IFS= read -r file; do printf 'tmp %s\n' "$(ioc_clean "$file")"; done
  done
  for exe in /proc/[0-9]*/exe; do
    target=$(readlink "$exe" 2>/dev/null) || continue
    case $target in
      /tmp/* | /var/tmp/* | /dev/shm/* | /memfd:*)
        printf 'process %s\n' "$(ioc_clean "${target% (deleted)}")"
        ;;
    esac
  done
}

# Erste 16 Zeichen der SHA-256-Prüfsumme einer Datei.
ioc_sum() {
  sha256sum <"$1" 2>/dev/null | cut -c1-16
}

# Konten mit UID 0 oder einer Anmelde-Shell, Mitglieder der Gruppe sudo, SSH-Schlüssel aller
# Konten, SSH- und sudo-Konfiguration.
ioc_accounts() {
  local file home
  awk -F: '$3 == 0 || $7 !~ /(nologin|false|sync|halt|shutdown)$/ {print "account " $1 " " $3 " " $7}' /etc/passwd
  printf 'account sudo:%s\n' "$(getent group sudo | cut -d: -f4)"
  for file in /etc/sudoers /etc/sudoers.d/* /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*; do
    [[ -f $file ]] && printf 'access %s %s\n' "$file" "$(ioc_sum "$file")"
  done
  cut -d: -f6 /etc/passwd | sort -u | while IFS= read -r home; do
    for file in "$home/.ssh/authorized_keys" "$home/.ssh/authorized_keys2"; do
      [[ -n $home && -f $file ]] && printf 'access %s %s\n' "$(ioc_clean "$file")" "$(ioc_sum "$file")"
    done
  done
  return 0
}

# v3.2.0 (Audit S-07): Ist das eine unveränderte Datei von PostEulen? Nur genau die Units des
# aktiven Releases (gleicher Inhalt), ihre Verknüpfungen in *.wants/ und die beiden Ergänzungen
# für Tor und Caddy – nicht mehr jede Datei, deren Name „posteulen“ enthält.
# $1 = Pfad, $2 = Release (Standard: das aktive).
ioc_own_file() {
  local file=$1 release=${2:-$PE_CURRENT} name
  name=${file##*/}
  case $file in
    /etc/systemd/system/*.wants/*)
      [[ -L $file && -f $release/deploy/systemd/$name && $(readlink "$file") == "/etc/systemd/system/$name" ]]
      ;;
    "/etc/systemd/system/$PE_TOR_UNIT.d/posteulen.conf")
      cmp -s -- "$file" "$release/deploy/systemd/tor-posteulen.conf"
      ;;
    "$PE_CADDY_DROPIN")
      cmp -s -- "$file" <(caddy_dropin_text)
      ;;
    # v3.3.1: die von PostEulen gesperrte Unit des QEMU-Gastagenten (SPEC 16.2).
    "/etc/systemd/system/$PE_GUEST_AGENT_UNIT")
      [[ -L $file && $(readlink "$file") == /dev/null ]]
      ;;
    /etc/systemd/system/posteulen*)
      [[ ! -L $file && -f $release/deploy/systemd/$name ]] && cmp -s -- "$file" "$release/deploy/systemd/$name"
      ;;
    *) return 1 ;;
  esac
}

# systemd-Units und Cronjobs, die weder aus einem Debian-Paket (die prüft dpkg --verify) noch
# von PostEulen stammen.
ioc_autostart() {
  local -a paths=()
  local file owned
  mapfile -t paths < <({
    find /etc/systemd/system /usr/local/lib/systemd/system /etc/cron.d /etc/cron.hourly \
      /etc/cron.daily /etc/cron.weekly /etc/cron.monthly /var/spool/cron/crontabs \
      -xdev \( -type f -o -type l \) 2>/dev/null
    for file in /etc/crontab /etc/rc.local; do [[ -e $file ]] && printf '%s\n' "$file"; done
  } | sort -u)
  ((${#paths[@]} > 0)) || return 0
  owned=$(dpkg-query -S -- "${paths[@]}" 2>/dev/null | sed -n 's/^[^:]*: //p' | sort -u || true)
  for file in "${paths[@]}"; do
    grep -qxF -- "$file" <<<"$owned" && continue
    ioc_own_file "$file" && continue
    if [[ -L $file ]]; then
      printf 'autostart %s -> %s\n' "$(ioc_clean "$file")" "$(ioc_clean "$(readlink "$file")")"
    else
      printf 'autostart %s %s\n' "$(ioc_clean "$file")" "$(ioc_sum "$file")"
    fi
  done
}

# Dateien des aktiven Releases: beim ersten Blick auf ein Release werden ihre Prüfsummen
# festgehalten ($1/release), danach ist jede veränderte oder neue Datei ein Fund. Fehlende
# Dateien zählen nicht (Aufräumen nach einem Update).
ioc_release() {
  local dir=$1 release=${2:-$PE_CURRENT} manifest real
  manifest=$dir/release
  real=$(readlink -f "$release" 2>/dev/null) || return 0
  [[ -d $real ]] || return 0
  if [[ $(head -n 1 "$manifest" 2>/dev/null) != "# $real" ]]; then
    { printf '# %s\n' "$real"; (cd "$real" && find . -xdev -type f -print0 | sort -z | xargs -0 -r sha256sum); } \
      >"$manifest.new" && mv -f "$manifest.new" "$manifest"
    return 0
  fi
  (cd "$real" && tail -n +2 "$manifest" | sha256sum --quiet -c - 2>/dev/null) |
    sed -n 's#^\./\(.*\): FAILED$#release \1#p' | head -n 100 || true
  comm -13 <(tail -n +2 "$manifest" | sed 's#^[0-9a-f]*  \./##' | sort) \
    <(cd "$real" && find . -xdev -type f | sed 's#^\./##' | sort) | head -n 100 |
    while IFS= read -r file; do printf 'release %s (neu)\n' "$(ioc_clean "$file")"; done
}

# Veränderte Dateien aus Debian-Paketen (Prüfsumme weicht ab); Konfigurationsdateien zählen
# nicht – die ändern Admins mit Absicht (sshd und sudo prüft ioc_accounts).
ioc_system() {
  dpkg --verify 2>/dev/null | awk '$1 ~ /^..5/ && $2 != "c" {print "system " $NF}' | head -n 100 || true
}

ioc_collect() {
  local dir=$1
  ioc_ports
  ioc_tmp
  ioc_accounts
  ioc_autostart
  ioc_release "$dir"
  ioc_system
}

# Kurze ID eines Funds (die das Adminpanel zum Bestätigen zurückgibt).
ioc_id() {
  printf '%s' "$1" | sha256sum | cut -c1-12
}

# Schreibt den Zustand fürs Adminpanel aus $1/pending („<ID> <Zeile>“). $2 = Zeit des Laufs.
ioc_write_state() {
  local dir=$1 checked=$2 total
  total=$(grep -c . "$dir/pending" 2>/dev/null || true)
  {
    printf 'checked_at=%s\nstate=ok\nbaseline_at=%s\nfindings=%s\n' \
      "$checked" "$(cat "$dir/baseline-at" 2>/dev/null || printf '%s' "$checked")" "${total:-0}"
    head -n 100 "$dir/pending" 2>/dev/null | sed 's/^/finding /'
  } | write_state ioc
}

# Die tägliche Prüfung. Argumente nur für Tests: $1 = Verzeichnis des Grundzustands.
# shellcheck disable=SC2120 # Das Argument ist optional (Tests).
check_ioc() {
  local dir=${1:-$PE_IOC_DIR} tmp checked line id category detail reported=0 extra=0
  install -d -m 0700 "$dir"
  exec 8>"$dir/lock"
  flock 8
  tmp=$(mktemp -d)
  checked=$(now)
  if ! ioc_collect "$dir" 2>"$tmp/error" | LC_ALL=C sort -u >"$tmp/now"; then
    printf 'checked_at=%s\nstate=failed\n' "$checked" | write_state ioc
    ops_report Einbruchsspuren warning \
      "Die tägliche Prüfung auf Einbruchsspuren ist fehlgeschlagen – das ist keine Entwarnung." \
      "$(head -c 300 "$tmp/error" | tr '\n' ' ')" \
      "Sofort erneut: sudo systemctl start posteulen-ioc.service – sonst läuft sie morgen wieder."
    rm -rf "$tmp"
    return 0
  fi
  if [[ ! -f $dir/baseline ]]; then
    # Erster Lauf: der Ist-Zustand ist der Grundzustand.
    cp "$tmp/now" "$dir/baseline"
    printf '%s' "$checked" >"$dir/baseline-at"
  fi
  LC_ALL=C sort -u "$dir/baseline" -o "$dir/baseline"
  cut -d' ' -f1 "$dir/pending" 2>/dev/null | sort >"$tmp/before" || true
  : >"$tmp/pending"
  while IFS= read -r line; do
    [[ -n $line ]] || continue
    id=$(ioc_id "$line")
    printf '%s %s\n' "$id" "$line" >>"$tmp/pending"
    grep -qxF "$id" "$tmp/before" && continue
    # Neu: einzeln ins Fehlerprotokoll, höchstens zehn je Lauf.
    if ((reported >= 10)); then
      extra=$((extra + 1))
      continue
    fi
    reported=$((reported + 1))
    category=${line%% *} detail=${line#* }
    ops_report Einbruchsspuren warning "Auffälligkeit auf dem Server ($(ioc_label "$category")): $detail" \
      "Tägliche Prüfung auf Einbruchsspuren: Abweichung vom Grundzustand des Servers." \
      "Im Adminpanel unter „Server der Instanz“ ansehen. Stammt sie von dir oder einem Update, mit „Ist in Ordnung“ übernehmen – sonst den Server sofort genauer untersuchen (Zugänge sperren, Passwörter und Schlüssel wechseln)."
  done < <(LC_ALL=C comm -13 "$dir/baseline" "$tmp/now")
  if ((extra > 0)); then
    ops_report Einbruchsspuren warning "Dazu $extra weitere Auffälligkeiten auf dem Server." \
      "Tägliche Prüfung auf Einbruchsspuren." "Alle Funde stehen im Adminpanel unter „Server der Instanz“."
  fi
  mv -f "$tmp/pending" "$dir/pending"
  ioc_write_state "$dir" "$checked"
  rm -rf "$tmp"
}

# Deutscher Name einer Art für das Fehlerprotokoll.
ioc_label() {
  case $1 in
    port) printf 'neuer offener Port' ;;
    tmp) printf 'ausführbare Datei in einem temporären Ordner' ;;
    process) printf 'Programm aus einem temporären Ordner oder dem Speicher' ;;
    account) printf 'Konto mit Root-Rechten oder Anmelde-Shell' ;;
    access) printf 'SSH-Schlüssel, SSH- oder sudo-Konfiguration' ;;
    autostart) printf 'Autostart nicht aus einem Paket' ;;
    release) printf 'Datei im PostEulen-Release verändert' ;;
    system) printf 'Systemdatei aus einem Debian-Paket verändert' ;;
    *) printf '%s' "$1" ;;
  esac
}

# „Ist in Ordnung“: die Funde mit den IDs aus $PE_IOC_ACCEPT kommen in den Grundzustand.
# Argumente nur für Tests: $1 = Verzeichnis des Grundzustands, $2 = Datei mit den IDs.
# shellcheck disable=SC2120 # Die Argumente sind optional (Tests).
ioc_accept() {
  local dir=${1:-$PE_IOC_DIR} accept=${2:-$PE_IOC_ACCEPT} id line tmp
  [[ -f $accept && -f $dir/pending ]] || return 0
  install -d -m 0700 "$dir"
  exec 8>"$dir/lock"
  flock 8
  tmp=$(mktemp -d)
  grep -E '^[0-9a-f]{12}$' "$accept" | head -n 1000 | sort -u >"$tmp/ids" || true
  : >"$tmp/pending"
  while IFS= read -r line; do
    id=${line%% *}
    if grep -qxF "$id" "$tmp/ids"; then
      printf '%s\n' "${line#* }" >>"$dir/baseline"
      # v3.2.0 (Audit S-06): jede Übernahme steht im Journal von root – auch eine, die ein
      # übernommener Dienst ausgelöst hätte, bleibt so nachvollziehbar.
      logger -t posteulen-ioc -- "Ist in Ordnung (Adminpanel): ${line#* }" 2>/dev/null || true
      # v3.3.4 (Audit M-13): und dauerhaft in einer Datei nur für root („sudo posteulen-cli ioc“) –
      # das Journal läuft irgendwann über, und das Adminpanel gehört zum geprüften Dienst.
      printf '%(%Y-%m-%d %H:%M)T %s\n' -1 "$line" >>"$dir/accepted"
    else
      printf '%s\n' "$line" >>"$tmp/pending"
    fi
  done <"$dir/pending"
  LC_ALL=C sort -u "$dir/baseline" -o "$dir/baseline"
  mv -f "$tmp/pending" "$dir/pending"
  if [[ -f $dir/accepted ]]; then
    tail -n 5000 "$dir/accepted" >"$tmp/accepted"
    mv -f "$tmp/accepted" "$dir/accepted"
  fi
  rm -rf "$tmp"
  as_service rm -f "$accept"
  ioc_write_state "$dir" "$(sed -n 's/^checked_at=//p' "$PE_STATUS/ioc" 2>/dev/null || now)"
}

# v3.3.4 (Audit M-13): Funde und Übernahmen aus den Dateien, die nur root schreiben kann. Das
# Adminpanel zeigt dasselbe, aber über den Dienst, den die Prüfung überwacht – im Zweifel gilt das
# hier. $1 = Verzeichnis (für Tests).
# shellcheck disable=SC2120 # Das Argument ist optional (Tests).
ioc_list() {
  local dir=${1:-$PE_IOC_DIR} line
  if [[ ! -f $dir/baseline ]]; then
    printf 'Noch keine Prüfung gelaufen. Anstoßen: sudo systemctl start posteulen-ioc.service\n'
    return 0
  fi
  [[ -s $dir/baseline-at ]] && printf 'Grundzustand vom %(%d.%m.%Y %H:%M)T.\n' "$(<"$dir/baseline-at")"
  printf '\nOffene Funde:\n'
  if [[ -s $dir/pending ]]; then
    while IFS= read -r line; do printf '  %s\n' "${line#* }"; done <"$dir/pending"
  else
    printf '  keine\n'
  fi
  printf '\nIm Adminpanel mit „Ist in Ordnung“ übernommen (seit 3.3.4, neueste zuletzt):\n'
  if [[ -s $dir/accepted ]]; then
    sed 's/^/  /' "$dir/accepted"
    printf '\nStammt eine Übernahme nicht von dir, hat jemand Zugriff auf Adminpanel oder Dienst.\n'
  else
    printf '  keine\n'
  fi
}

# Nur beim Aufruf, nicht beim Einlesen (die Tests lesen die Funktionen ein).
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  require_root
  cd /
  case ${1:-} in
    updates) check_updates ;;
    blocklists) check_blocklists ;;
    osv) check_osv "" ;;
    ioc)
      # Nicht während eines Updates – das Release wechselt sonst mitten in der Prüfung.
      exec 9>"$PE_UPDATE_LOCK"
      flock -w 3600 9 || exit 0
      check_ioc
      ;;
    ioc-accept) ioc_accept ;;
    ioc-list) ioc_list "$PE_IOC_DIR" ;;
    *) die "Aufruf: server-check.sh <updates|blocklists|osv|ioc|ioc-accept|ioc-list>" ;;
  esac
fi
