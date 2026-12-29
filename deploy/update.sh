#!/usr/bin/env bash
# Update-Ablauf der NEUEN Version (SPEC 16.3). Wird von posteulen-update aufgerufen.
#
#   update.sh --apply <bisheriges Release>   dieses Release einspielen
#   update.sh --rollback                     zum vorigen Release zurück (aus dem aktiven Release)
#
# Ablauf: Aufräumen → Update-Schritte → Bauen im Staging (alter Stand läuft weiter) → Release →
# Sicherung → Dienst stoppen → Migrationen → Umschalten → Konfiguration → Start → Funktionsprüfung
# → Aufräumen. Schlägt ein Schritt ab der Sicherung fehl, geht es automatisch samt Datenbank zum
# bisherigen Release zurück. v1.4.1: Was ein gescheitertes Update hinterlässt (Staging oder neues
# Release), wird in jedem Fall entfernt.
# -E: die Fehlerbehandlung (trap ERR) gilt auch in Funktionen.
set -Eeuo pipefail
SELF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=deploy/lib.sh
source "$SELF_DIR/lib.sh"
RELEASE=$(cd "$SELF_DIR/.." && pwd)
require_root
# v1.0: neutrales Arbeitsverzeichnis für Befehle, die als Dienstbenutzer laufen (siehe backup.sh).
cd /

domain=$(conf_get POSTEULEN_DOMAIN)
test_mode=$(conf_get POSTEULEN_TEST_MODE)
[[ $test_mode == 1 ]] || test_mode=0
rm -f "$PE_NOTICES"

# Stellt Release und Datenbank wieder her. $1 = Release, $2 = Momentaufnahme der Datenbank.
restore() {
  local release=$1 snapshot=$2
  # v3.3.5: hält auch den Dienst der Verwaltung an (PartOf=).
  systemctl stop posteulen.service || true
  systemctl stop "$PE_PANEL_UNIT" >/dev/null 2>&1 || true
  if [[ -n $snapshot ]]; then
    [[ -f $snapshot ]] || die "Momentaufnahme $snapshot fehlt – automatischer Rückfall unmöglich." "Ein Backup nach README.md (Abschnitt Wiederherstellung) einspielen."
    # v1.0: als Dienstbenutzer – root folgt im Datenverzeichnis des Dienstes keinen Links.
    runuser -u "$PE_USER" -- rm -f "$PE_DATA/posteulen.sqlite-wal" "$PE_DATA/posteulen.sqlite-shm"
    if [[ $snapshot == "$PE_SNAPSHOTS_LEGACY"/* ]]; then
      # Altbestand bis 3.1.1: die Momentaufnahme liegt beim Dienst.
      runuser -u "$PE_USER" -- install -m 0600 "$snapshot" "$PE_DATA/posteulen.sqlite"
    else
      # v3.2.0 (Audit S-19): root liest die eigene Momentaufnahme, der Dienst schreibt.
      # shellcheck disable=SC2016 # $1 wertet die innere Shell aus.
      runuser -u "$PE_USER" -- sh -c 'umask 077 && cat >"$1.restore" && mv -f "$1.restore" "$1"' sh \
        "$PE_DATA/posteulen.sqlite" <"$snapshot"
    fi
  fi
  restore_panel "$release" "$snapshot"
  switch_symlink "$release" "$PE_CURRENT"
  # v0.9: Eine Version vor 0.9 kennt keinen Onion-Dienst – Tor ruht dann (Schlüssel bleiben
  # erhalten); das nächste Update auf 0.9 oder neuer startet ihn wieder.
  [[ -x $release/deploy/tor.sh ]] || systemctl stop "$PE_TOR_UNIT" >/dev/null 2>&1 || true
  restore_tor_units "$release"
  "$release/deploy/configure.sh"
  # v3.3.5: beobachten sonst weiter die Dateien der verlassenen Version.
  systemctl try-restart posteulen-ioc-accept.path posteulen-maintenance-backup.path posteulen-tor.path >/dev/null 2>&1 || true
  systemctl start posteulen.service
  health_check "$domain" "$test_mode"
}

# v3.3.5: Die Units des Tor-Schalters schreibt sonst nur „tor.sh setup“, das beim Rückfall nicht
# läuft. Ohne das hier läsen sie die Schalter weiter dort, wo die verlassene Version sie ablegt.
restore_tor_units() {
  local units=$1/deploy/systemd unit
  [[ -f $units/tor-posteulen.conf && -d /etc/systemd/system/$PE_TOR_UNIT.d ]] || return 0
  for unit in posteulen-tor.path posteulen-tor-apply.service posteulen-tor-failed.service; do
    [[ ! -f $units/$unit ]] || install -m 0644 "$units/$unit" "/etc/systemd/system/$unit"
  done
  install -m 0644 "$units/tor-posteulen.conf" "/etc/systemd/system/$PE_TOR_UNIT.d/posteulen.conf"
  systemctl daemon-reload
}

# v3.3.5: die Verwaltung zum Release passend machen. Eine Version vor 3.3.5 hat dafür keinen eigenen
# Dienst: Ihre Zugänge stehen in der wiederhergestellten Spieldatenbank, und die eigene Datenbank
# muss weg – das nächste Update übernimmt die Zugänge dann wieder von dort.
restore_panel() {
  local release=$1 snapshot=${2%.sqlite}.panel.sqlite name
  id -u "$PE_PANEL_USER" >/dev/null 2>&1 || return 0
  if [[ ! -f $release/deploy/systemd/$PE_PANEL_UNIT ]]; then
    for name in tor-switch tor-admin-switch tor-bots-switch auto-update-switch osv-switch; do
      move_switch "$name" "$PE_PANEL_USER" "$PE_PANEL" "$PE_USER" "$PE_DATA"
    done
    runuser -u "$PE_PANEL_USER" -- find "$PE_PANEL" -mindepth 1 -maxdepth 1 -type f -delete
    rm -f "/etc/systemd/system/$PE_PANEL_UNIT"
    return 0
  fi
  [[ -n $2 && -f $snapshot ]] || return 0
  runuser -u "$PE_PANEL_USER" -- rm -f "$PE_PANEL/panel.sqlite-wal" "$PE_PANEL/panel.sqlite-shm"
  # shellcheck disable=SC2016 # $1 wertet die innere Shell aus.
  runuser -u "$PE_PANEL_USER" -- sh -c 'umask 077 && cat >"$1.restore" && mv -f "$1.restore" "$1"' sh \
    "$PE_PANEL/panel.sqlite" <"$snapshot"
}

if [[ ${1:-} == --rollback ]]; then
  previous=$(cat "$PE_STATE/previous-release" 2>/dev/null || true)
  snapshot=$(cat "$PE_STATE/previous-snapshot" 2>/dev/null || true)
  [[ -n $previous && -d $previous ]] || die "Kein vorheriges Release vorhanden." "Rückfall ist nur nach einem Update möglich."
  [[ -n $snapshot && -f $snapshot ]] || die "Die Datenbank-Momentaufnahme vor dem letzten Update fehlt (älter als 7 Tage?)." "Ein Backup nach README.md einspielen."
  warn "Zurück zu $(release_version "$previous"). Alles, was seit dem letzten Update entstanden ist (Briefe, Konten, Gold …), geht verloren."
  ask_yes_no "Wirklich zurückkehren?" nein "" || die "Abgebrochen." "Nichts wurde verändert."
  current=$(readlink -f "$PE_CURRENT")
  restore "$previous" "$snapshot" || die "Der Rückfall ist fehlgeschlagen." "„journalctl -u posteulen -u posteulen-panel -n 100“ ansehen."
  printf '%s\n' "$current" >"$PE_STATE/rolled-back-from"
  rm -f "$PE_STATE/previous-release" "$PE_STATE/previous-snapshot"
  ok "Zurück auf $(release_version "$previous")."
  show_notices
  exit 0
fi

[[ ${1:-} == --apply && -n ${2:-} ]] || die "Aufruf nur über posteulen-update."
# v1.4.3: Fortschritt (SPEC 16.1) – neun Schritte hier, dazu die von posteulen-update.
progress_init $((${PE_PROGRESS_STEP:-0} + 9)) "${PE_PROGRESS_STEP:-0}"
old_release=$2
old_version=$(release_version "$old_release")
new_version=$(release_version "$RELEASE")
info "Update von $old_version auf $new_version"

# v1.4.1: Was dieses Update anlegt (Staging bzw. das neue Release), verschwindet wieder, wenn es
# nicht zum aktiven Release wird – ob der Build, eine Prüfung oder der Start scheitert.
finished=0
discard_failed() {
  local active
  rm -rf "$PE_NPM_CACHE"
  [[ $finished -eq 1 ]] && return 0
  active=$(readlink -f "$PE_CURRENT" 2>/dev/null || true)
  if [[ $RELEASE != "$active" && $RELEASE != "$old_release" ]]; then
    rm -rf "$RELEASE"
    printf '%s\n' "Das unfertige Release $(basename "$RELEASE") wurde entfernt." >&2
  fi
}
trap discard_failed EXIT

# v1.4.1: Aufräumen vor dem Build (SPEC 16.3) – auch dann, wenn eine ältere Version das Update
# gestartet hat (deren posteulen-update räumt noch nicht auf): verwaiste Staging-Verzeichnisse,
# alle Releases außer dem aktiven, dem vorigen und diesem; die bleibenden werden verkleinert.
step "Räume alte Versionen auf und bereite das Update vor …"
clean_staging "$RELEASE"
prune_releases "$RELEASE"
busy --show 'Update-Schritte dieser Version' "$RELEASE/deploy/update-steps.sh" "$old_version"
step "Baue die neue Version – auf schwachen Servern bis zu 30 Minuten. PostEulen läuft solange weiter."
build_release "$RELEASE" || die "Der Build ist fehlgeschlagen; der bisherige Stand läuft unverändert weiter." "Ausgabe oben lesen und erneut versuchen."

# v1.4.1: Erst der fertige, verkleinerte Build wird ein Release.
if [[ $RELEASE == "$PE_STAGING"/* ]]; then
  target_dir="$PE_RELEASES/$(basename "$RELEASE")"
  rm -rf "$target_dir"
  mv -T "$RELEASE" "$target_dir"
  RELEASE=$target_dir
fi

step "Sichere die Datenbank …"
busy 'Sicherung vor dem Update' "$old_release/deploy/backup.sh" --reason update
snapshot=$(cat "$PE_STATE/last-snapshot")

rollback_on_error() {
  trap - ERR
  warn "Das Update ist fehlgeschlagen. Kehre automatisch zu $old_version zurück …"
  if restore "$old_release" "$snapshot"; then
    die "Das Update auf $new_version ist fehlgeschlagen. Version $old_version läuft wieder mit dem Datenstand von vor dem Update." "„journalctl -u posteulen -u posteulen-panel -n 100“ ansehen und den Fehler melden."
  fi
  die "Update UND automatischer Rückfall sind fehlgeschlagen." "README.md, Abschnitt „Wenn ein Update schiefgeht“."
}
trap rollback_on_error ERR

step "Halte PostEulen kurz an und passe die Datenbank an …"
systemctl stop posteulen.service
# v3.3.5: Benutzer und Verzeichnis der Verwaltung, dann beide Datenbanken.
ensure_users
busy 'Datenbank anpassen' migrate_databases "$RELEASE"
admin_output=$(as_panel node "$RELEASE/backend/src/cli.ts" admin-init)
# v0.8: Zugang zum Bots-Kontrollzentrum – nur beim ersten Update mit dem Kontrollzentrum.
bots_output=$(as_panel node "$RELEASE/backend/src/cli.ts" bots-init)
switch_symlink "$RELEASE" "$PE_CURRENT"
# v0.9: Onion-Dienst einrichten bzw. erhalten (SPEC 16.5). Probleme mit Tor lösen nie einen
# Rückfall aus – tor.sh endet immer erfolgreich und meldet sie als Hinweis.
step "Richte das Tor-Netz ein …"
busy --show 'Tor einrichten' "$RELEASE/deploy/tor.sh" setup || true
step "Schreibe die Konfiguration …"
busy --show 'Konfiguration schreiben' "$RELEASE/deploy/configure.sh"
step "Starte PostEulen und prüfe, ob alles erreichbar ist …"
systemctl start posteulen.service
busy --show 'Funktionsprüfung' health_check "$domain" "$test_mode"
trap - ERR
finished=1
step "Prüfe die Onion-Adresse über das Tor-Netz …"
busy --show 'Prüfung über das Tor-Netz' "$RELEASE/deploy/tor.sh" check --network || true

step "Räume auf …"
printf '%s\n' "$old_release" >"$PE_STATE/previous-release"
printf '%s\n' "$snapshot" >"$PE_STATE/previous-snapshot"
# v1.4.1: Es bleiben das aktive und das unmittelbar vorige Release (SPEC 16.3); beide sind
# geschützt. Dazu die einmalige Umstellung: Das dauerhafte Update-Repository bis 1.4.0 entfällt.
prune_releases
clean_staging
remove_legacy_repo
ok "PostEulen läuft jetzt in Version $new_version."
# v1.4.2: Eine Tor-only-Instanz hat ihre Panels nur unter den Onion-Adressen (SPEC 16.6).
admin_url=https://admin.$domain bots_url=https://bots.$domain
if tor_only; then
  admin_url="http://$(onion_host "$PE_ONION_KEYS_ADMIN") (im Tor Browser)"
  bots_url="http://$(onion_host "$PE_ONION_KEYS_BOTS") (im Tor Browser)"
fi
admin_password=$(sed -n 's/^ADMIN-ERSTPASSWORT: //p' <<<"$admin_output")
if [[ -n $admin_password ]]; then
  banner "Neu: Adminpanel. Erstpasswort (wird nur jetzt angezeigt): $admin_password" \
    "Anmelden unter $admin_url – beim ersten Login muss es geändert werden."
fi
bots_password=$(sed -n 's/^BOTS-ERSTPASSWORT: //p' <<<"$bots_output")
if [[ -n $bots_password ]]; then
  banner "Neu: Bots-Kontrollzentrum. Erstpasswort (wird nur jetzt angezeigt): $bots_password" \
    "Anmelden unter $bots_url – beim ersten Login muss es geändert werden." \
    "Vergessen? „sudo posteulen-cli bots-reset“ erzeugt ein neues."
fi
if [[ -f $RELEASE/CHANGELOG.md ]]; then
  info "Hinweise für Betreiber (CHANGELOG.md):"
  sed -n '1,40p' "$RELEASE/CHANGELOG.md"
fi
# v0.9: alles, was bei Erreichbarkeit (www, IPv4/IPv6) oder Tor nicht stimmt, gesammelt am Ende.
show_notices
