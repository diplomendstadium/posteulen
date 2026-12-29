#!/usr/bin/env bash
# v3.3.1: Umzug auf einen Server mit anderer Architektur (SPEC 16.1, 16.4, 17.6). Läuft als root in
# einer emulierten arm64-VM (aufgerufen von run-vm-tests.sh mit POSTEULEN_VM_ARM64=1).
# $1 = Basisversion. In /var/tmp/umzug liegt, was die README außerhalb des Servers zu sichern
# verlangt – erstellt auf dem amd64-Server des Hauptszenarios (vm-scenario.sh, Abschnitt 7) –,
# dazu der Zustand des Testkontos und die bisherigen Onion-Adressen.
set -euo pipefail
base=$1
v1="v$base-vmtest.1"
DOMAIN=posteulen.test
kit=/var/tmp/umzug
pass=0 failed=0
check() {
  local name=$1
  shift
  if "$@"; then printf '\e[32m✔\e[0m %s\n' "$name"; pass=$((pass + 1)); else printf '\e[31m✘\e[0m %s\n' "$name"; failed=$((failed + 1)); fi
}
api_version() {
  curl -s --insecure --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/api/health" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p'
}
sql() {
  runuser -u posteulen -- node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/var/lib/posteulen/posteulen.sqlite');const r=d.prepare(process.argv[1]).all();console.log(JSON.stringify(r))" "$1"
}
panel_sql() {
  runuser -u posteulen-panel -- node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('/var/lib/posteulen-panel/panel.sqlite');const r=d.prepare(process.argv[1]).all();console.log(JSON.stringify(r))" "$1"
}
has_marker() { [[ $(sql "SELECT value FROM settings WHERE key = 'vmtest-marker'") == *bleibt* ]]; }
ACCOUNT_NAME='Vm Testeule'
ACCOUNT_PASSWORD='ein langes Passwort fuer die VM'
account() {
  NODE_EXTRA_CA_CERTS=/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt \
    node /opt/posteulen/current/deploy/test/vm-account.ts "$1" "$ACCOUNT_NAME" "$ACCOUNT_PASSWORD" "${2:-}"
}
onion_of() { tr -d '[:space:]' <"/etc/posteulen/$1/hostname" 2>/dev/null; }
# Die vorkompilierte Bildbibliothek für arm64 lädt und kodiert ein Bild (Bilder der Bots, SPEC 10.11).
sharp_works() {
  [[ -d /opt/posteulen/current/node_modules/@img/sharp-linux-arm64 ]] &&
    (cd /opt/posteulen/current/backend && node --input-type=module -e \
      "const s=(await import('sharp')).default;const b=await s({create:{width:2,height:2,channels:3,background:'#fff'}}).webp().toBuffer();if(b.length<10)process.exit(1)")
}
hoster_protected() {
  [[ $(dpkg-query -W -f='${db:Status-Status}' qemu-guest-agent 2>/dev/null) != installed ]] &&
    [[ $(readlink /etc/systemd/system/qemu-guest-agent.service) == /dev/null ]] &&
    [[ -f /etc/cloud/cloud-init.disabled ]]
}

apt-get update -qq && apt-get install -y -qq git qemu-guest-agent >/dev/null
git clone --quiet --bare /var/tmp/posteulen.bundle /srv/posteulen.git
rm -f /var/tmp/posteulen.bundle
git -C /srv/posteulen.git config uploadpack.allowFilter true
printf '127.0.0.1 %s admin.%s bots.%s www.%s\n' "$DOMAIN" "$DOMAIN" "$DOMAIN" "$DOMAIN" >>/etc/hosts

echo "── A1. Ein Server mit arm64"
check "Architektur arm64" test "$(dpkg --print-architecture)" = arm64

echo "── A2. Umzug vom amd64-Server: Wiederherstellung nach README.md"
backup=$(find "$kit" -name '*-taeglich.sqlite.age' | head -1)
panel_backup=$(find "$kit" -name 'posteulen-panel-*-taeglich.db.age' | head -1)
onion_kit=$(find "$kit" -name 'posteulen-onion-*.tar.age' | head -1)
check "Sicherung, Geheimnis-Datei und Backup-Schlüssel vom amd64-Server da" \
  test -n "$backup" -a -s "$kit/posteulen-secrets.json" -a -s "$kit/posteulen-backup-schluessel.txt"
# Schritt 1 der readme: Geheimnis-Datei und Onion-Schlüssel vor der Installation zurücklegen.
install -d -m 0700 /etc/posteulen
install -m 0600 "$kit/posteulen-secrets.json" /etc/posteulen/secrets.json
# Auf einem frischen Server fehlt age noch (README: zuerst installieren).
apt-get install -y -qq age >/dev/null
[[ -n $onion_kit ]] && age --decrypt --identity "$kit/posteulen-backup-schluessel.txt" "$onion_kit" | tar -x -C /etc/posteulen
old_pub=$(sed -n 's/^# public key: //p' "$kit/posteulen-backup-schluessel.txt")
# Schritt 2: aus dem kleinen Startklon installieren, mit dem bisherigen öffentlichen Backup-Schlüssel.
git clone --quiet --depth=1 --filter=blob:none --sparse --branch "$v1" file:///srv/posteulen.git /root/posteulen
git -C /root/posteulen sparse-checkout set deploy
start=$(date +%s)
# Emuliert startet der Server viel langsamer: bis zu 20 Minuten auf den Health-Endpunkt warten.
export POSTEULEN_HEALTH_TRIES=600
check "install.sh auf arm64 mit geretteter Geheimnis-Datei" /root/posteulen/deploy/install.sh --domain "$DOMAIN" \
  --test-mode --yes --repo file:///srv/posteulen.git --ref "$v1" --ssh-hardening ja --backup-pubkey "$old_pub"
echo "   Dauer (emuliert): $(($(date +%s) - start)) s"
check "Bildbibliothek für arm64 geladen und benutzt" sharp_works
check "QEMU-Gastagent entfernt und gesperrt, cloud-init aus" hoster_protected
# Schritt 3: Sicherung einspielen.
systemctl stop posteulen
(umask 077 && age --decrypt --identity "$kit/posteulen-backup-schluessel.txt" --output /root/restore.sqlite "$backup")
rm -f /var/lib/posteulen/posteulen.sqlite-wal /var/lib/posteulen/posteulen.sqlite-shm
install -m 0600 -o posteulen -g posteulen /root/restore.sqlite /var/lib/posteulen/posteulen.sqlite
rm -f /root/restore.sqlite
# v3.3.5: dazu die Zugänge der Verwaltung.
new_access=$(panel_sql 'SELECT hex(opaque_record) AS r FROM bots_admin')
(umask 077 && age --decrypt --identity "$kit/posteulen-backup-schluessel.txt" --output /root/panel.sqlite "$panel_backup")
rm -f /var/lib/posteulen-panel/panel.sqlite-wal /var/lib/posteulen-panel/panel.sqlite-shm
install -m 0600 -o posteulen-panel -g posteulen-panel /root/panel.sqlite /var/lib/posteulen-panel/panel.sqlite
rm -f /root/panel.sqlite
check "posteulen-cli migrate" posteulen-cli migrate
check "Zugänge der Verwaltung vom amd64-Server da" test "$(panel_sql 'SELECT hex(opaque_record) AS r FROM bots_admin')" != "$new_access"
check "posteulen-cli check nach dem Umzug" posteulen-cli check
systemctl start posteulen
for _ in $(seq 1 240); do [[ -n $(api_version) ]] && break; sleep 5; done
check "Version $v1 antwortet" test "$(api_version)" = "${v1#v}"
check "Daten vom amd64-Server da" has_marker
check "Verwaltung läuft als eigener Dienst" systemctl is-active --quiet posteulen-panel.service
install -m 0600 "$kit/vmtest-account.json" /root/vmtest-account.json
check "Konto vom amd64-Server meldet sich an" account login
check "Brief vom amd64-Server für beide lesbar" account letters-check --delivered
if [[ -s $kit/onion-hosts ]]; then
  check "Onion-Adressen vom amd64-Server übernommen" \
    test "$(onion_of onion) $(onion_of onion-admin) $(onion_of onion-bots)" = "$(cat "$kit/onion-hosts")"
fi

echo "── A3. Und zurück: eine Sicherung des arm64-Servers für den amd64-Rechner"
# Der Host (amd64) öffnet die hier geschriebene Datenbank und prüft sie (run-vm-tests.sh).
systemctl start posteulen-backup.service
newest=$(find /var/backups/posteulen -name '*-taeglich.sqlite.age' | sort | tail -1)
age --decrypt --identity "$kit/posteulen-backup-schluessel.txt" --output /var/tmp/arm64.sqlite "$newest"
chmod 0644 /var/tmp/arm64.sqlite
check "Sicherung des arm64-Servers mit dem bisherigen Schlüssel lesbar" \
  bash -c "[[ \$(head -c 15 /var/tmp/arm64.sqlite) == 'SQLite format 3' ]]"
rm -rf "$kit"

echo
echo "arm64: $pass bestanden, $failed fehlgeschlagen."
[[ $failed -eq 0 ]]
