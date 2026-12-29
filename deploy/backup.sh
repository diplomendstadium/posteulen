#!/usr/bin/env bash
# Konsistente, verschlüsselte Sicherung der Datenbank (SPEC 16.4 Punkt 5, SPEC Anhang L.7).
# Aufruf: backup.sh [--reason taeglich|update|manuell|wartung]
# v2.0.2: „wartung“ zu Beginn des Wartungsmodus (posteulen-maintenance-backup.path); das Ergebnis
# steht danach im Adminpanel (posteulen-cli maintenance-backup ok|failed).
# Bei --reason update bleibt zusätzlich eine unverschlüsselte Momentaufnahme in
# /var/backups/posteulen/snapshots (nur root, nur für den automatischen Rückfall, D-29); auch sie
# wird nach 7 Tagen gelöscht. v3.2.0 (Audit S-19): Dateien aus dem Datenverzeichnis liest root
# nur über den Dienstbenutzer (ein dort abgelegter Link führt so nirgendwohin, wo der Dienst
# nicht ohnehin hinkommt), und die Momentaufnahmen liegen nicht mehr beim Dienst.
set -euo pipefail
SELF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=deploy/lib.sh
source "$SELF_DIR/lib.sh"
RELEASE=$(cd "$SELF_DIR/.." && pwd)

reason=manuell
while [[ $# -gt 0 ]]; do
  case $1 in
    --reason) reason=${2:-}; shift 2 ;;
    *) die "Unbekannter Parameter: $1" ;;
  esac
done
[[ $reason =~ ^(taeglich|update|manuell|wartung)$ ]] || die "Ungültiger Grund: $reason"

require_root
# v1.0: Befehle als Dienstbenutzer brauchen ein Arbeitsverzeichnis, das er betreten darf (find
# bricht sonst ab, z. B. wenn der Aufruf aus dem Home-Verzeichnis eines anderen Benutzers kommt).
cd /
[[ -f $PE_BACKUP_PUB ]] || die "Öffentlicher Backup-Schlüssel fehlt: $PE_BACKUP_PUB" "install.sh erneut ausführen."
[[ -f $PE_DATA/posteulen.sqlite ]] || die "Keine Datenbank gefunden." "Ist PostEulen installiert?"

install -d -m 0700 -o root -g root "$PE_BACKUPS"
# v1.0: Alles unterhalb des Datenverzeichnisses legt, verschiebt und löscht der Dienstbenutzer
# selbst. Als root würden install, chown und rm einem Link folgen, den ein gekaperter Dienst dort
# ablegt – und ihm so fremde Verzeichnisse oder Dateien übereignen.
runuser -u "$PE_USER" -- install -d -m 0700 "$PE_DATA/tmp"
install -d -m 0700 -o root -g root "$PE_SNAPSHOTS"

stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(runuser -u "$PE_USER" -- mktemp -d "$PE_DATA/tmp/backup.XXXXXX")
panel_tmp=''
# v3.3.4 (Audit M-11): Nach einem Abbruch bleiben keine halben Dateien (*.part) liegen – weder von
# diesem Lauf noch von einem früheren, den z. B. ein Stromausfall beendet hat.
# shellcheck disable=SC2317 # wird über trap aufgerufen
cleanup() {
  runuser -u "$PE_USER" -- rm -rf "$tmp"
  [[ -z $panel_tmp ]] || runuser -u "$PE_PANEL_USER" -- rm -rf "$panel_tmp"
  rm -f "$PE_BACKUPS"/*"-$stamp-$reason".*.part "$PE_SNAPSHOTS/vor-update-$stamp".*.part
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
find "$PE_BACKUPS" -maxdepth 2 -type f -name '*.part' -mmin +1440 -delete

# Eine fertige Datei erst auf die Platte schreiben, dann unter ihrem Namen zeigen und auch den
# Verzeichniseintrag sichern: Was wie eine Sicherung heißt, ist nach einem Absturz vollständig.
finish_file() {
  chmod 0600 "$1.part"
  sync -- "$1.part"
  mv -T -- "$1.part" "$1"
  sync -- "${1%/*}"
}
plain="$tmp/posteulen.sqlite"

# Als Dienstbenutzer, damit keine root-eigenen WAL-Dateien entstehen.
as_service node "$RELEASE/backend/src/cli.ts" backup --out "$plain" >/dev/null

target="$PE_BACKUPS/posteulen-$stamp-$reason.sqlite.age"
(umask 077 && runuser -u "$PE_USER" -- cat -- "$plain" |
  age --encrypt --recipients-file "$PE_BACKUP_PUB" --output "$target.part")
finish_file "$target"

if [[ $reason == update ]]; then
  snapshot="$PE_SNAPSHOTS/vor-update-$stamp.sqlite"
  (umask 077 && runuser -u "$PE_USER" -- cat -- "$plain" >"$snapshot.part")
  finish_file "$snapshot"
fi

# v3.3.5: die Datenbank der Verwaltung (Zugänge und Schalter), gelesen als ihr Benutzer. Vor einem
# Update gehört sie zur Momentaufnahme; sonst bricht ein Fehler hier die Sicherung nicht ab.
backup_panel() {
  local plain target="$PE_BACKUPS/posteulen-panel-$stamp-$reason.db.age"
  panel_tmp=$(runuser -u "$PE_PANEL_USER" -- mktemp -d "$PE_PANEL/backup.XXXXXX") || return 1
  plain=$panel_tmp/panel.sqlite
  as_panel node "$RELEASE/backend/src/cli.ts" panel-backup --out "$plain" >/dev/null || return 1
  (umask 077 && runuser -u "$PE_PANEL_USER" -- cat -- "$plain" |
    age --encrypt --recipients-file "$PE_BACKUP_PUB" --output "$target.part") || return 1
  finish_file "$target" || return 1
  [[ $reason == update ]] || return 0
  (umask 077 && runuser -u "$PE_PANEL_USER" -- cat -- "$plain" >"${snapshot%.sqlite}.panel.sqlite.part") || return 1
  finish_file "${snapshot%.sqlite}.panel.sqlite"
}
if [[ -f $PE_PANEL/panel.sqlite ]] && ! backup_panel; then
  [[ $reason != update ]] || die "Die Zugänge der Verwaltung ließen sich nicht sichern." "„journalctl -u posteulen-panel -n 50“ ansehen."
  warn "Sicherung der Zugänge der Verwaltung fehlgeschlagen – die Datenbanksicherung ist trotzdem da."
fi

# Erst jetzt ist die Momentaufnahme vollständig.
if [[ $reason == update ]]; then
  install -d -m 0755 "$PE_STATE"
  printf '%s\n' "$snapshot" >"$PE_STATE/last-snapshot"
fi

# v0.9: die Schlüssel des Onion-Dienstes (SPEC 16.5), verschlüsselt wie die Datenbank. Mit ihnen
# behält ein wiederhergestellter Server dieselbe Onion-Adresse. Ein Fehler hier bricht nicht ab.
# v1.4: mit den Schlüsseln der Onion-Adressen von Adminpanel und Bots-Kontrollzentrum.
if [[ -s $PE_ONION_KEYS/hs_ed25519_secret_key ]]; then
  onion_target="$PE_BACKUPS/posteulen-onion-$stamp-$reason.tar.age"
  onion_dirs=(onion)
  [[ -s $PE_ONION_KEYS_ADMIN/hs_ed25519_secret_key ]] && onion_dirs+=(onion-admin)
  [[ -s $PE_ONION_KEYS_BOTS/hs_ed25519_secret_key ]] && onion_dirs+=(onion-bots)
  if (umask 077 && tar -C "$PE_ETC" -cf - "${onion_dirs[@]}" | age --encrypt --recipients-file "$PE_BACKUP_PUB" --output "$onion_target.part"); then
    finish_file "$onion_target"
  else
    rm -f "$onion_target.part"
    warn "Sicherung der Onion-Schlüssel fehlgeschlagen – die Datenbanksicherung ist trotzdem da."
  fi
fi

# v0.8: alle Bot-Definitionen und Events mit Bildern als importierbare ZIP-Datei, unverschlüsselt
# (enthält keine Briefe von Spielern), SPEC Anhang S. Ein Fehler hier bricht die Sicherung nicht ab.
bots_zip="$PE_BACKUPS/posteulen-bots-$stamp-$reason.zip"
if as_service node "$RELEASE/backend/src/cli.ts" bots-export --out "$tmp/bots.zip" >/dev/null; then
  (umask 077 && runuser -u "$PE_USER" -- cat -- "$tmp/bots.zip" >"$bots_zip.part")
  finish_file "$bots_zip"
else
  warn "Export der Bots fehlgeschlagen – die Datenbanksicherung ist trotzdem da."
fi

# Aufbewahrung: höchstens 7 Tage (SPEC 8.11, 16.3).
find "$PE_BACKUPS" -maxdepth 1 -name 'posteulen-*.sqlite.age' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete
find "$PE_BACKUPS" -maxdepth 1 -name 'posteulen-panel-*.db.age' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete
find "$PE_BACKUPS" -maxdepth 1 -name 'posteulen-bots-*.zip' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete
find "$PE_BACKUPS" -maxdepth 1 -name 'posteulen-onion-*.tar.age' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete
find "$PE_SNAPSHOTS" -maxdepth 1 -name 'vor-update-*.sqlite' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete
# Altbestand bis 3.1.1: Momentaufnahmen im Datenverzeichnis (als Dienstbenutzer gelöscht).
[[ -d $PE_SNAPSHOTS_LEGACY ]] &&
  runuser -u "$PE_USER" -- find "$PE_SNAPSHOTS_LEGACY" -maxdepth 1 -name 'vor-update-*.sqlite' -mmin +$((PE_BACKUP_DAYS * 24 * 60)) -delete

# v2.0.2: die Sicherung zu Beginn einer Wartung meldet sich im Adminpanel (SPEC 13 Punkt 17).
if [[ $reason == wartung ]]; then
  as_service node "$RELEASE/backend/src/cli.ts" maintenance-backup ok >/dev/null ||
    warn "Ergebnis der Sicherung konnte nicht ins Adminpanel geschrieben werden."
fi

ok "Sicherung erstellt: $target"
