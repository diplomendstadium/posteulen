#!/usr/bin/env bash
# Installations- und Update-Test in einer frischen Debian-13-VM (SPEC 17.6, D-22).
# Läuft auf dem Entwicklungsrechner ohne root (QEMU/KVM, Benutzer-Netzwerk).
#
#   npm run test:vm                  testet den committeten Stand (HEAD)
#   KEEP_VM=1 npm run test:vm        VM danach nicht beenden (SSH: Port 2222)
#
# Ablauf: Cloud-Image laden und prüfen → VM starten → aus HEAD vier Test-Versionen bauen
# (gut, gut, mit kaputter Migration, mit kaputtem Build) → Szenario deploy/test/vm-scenario.sh
# in der VM. v1.4.2: danach eine zweite, frische VM für die Installation nur im Tor-Netz
# (deploy/test/vm-tor-only.sh; überspringen mit POSTEULEN_VM_TOR_ONLY=0, nur sie mit
# POSTEULEN_VM_MAIN=0). v3.3.1: mit POSTEULEN_VM_ARM64=1 zuletzt eine emulierte arm64-VM, auf die
# der amd64-Server des Hauptszenarios umzieht (deploy/test/vm-arm64.sh; braucht qemu-system-aarch64
# und die AAVMF-Firmware, dauert ohne KVM mehrere Stunden).
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
CACHE=${POSTEULEN_VM_CACHE:-$HOME/.cache/posteulen-vm}
IMAGE_URL=https://cloud.debian.org/images/cloud/trixie/latest
IMAGE=debian-13-genericcloud-amd64.qcow2
IMAGE_ARM64=debian-13-genericcloud-arm64.qcow2
ARM64=${POSTEULEN_VM_ARM64:-0}
AAVMF_CODE=/usr/share/AAVMF/AAVMF_CODE.no-secboot.fd
AAVMF_VARS=/usr/share/AAVMF/AAVMF_VARS.fd
SSH_PORT=${POSTEULEN_VM_SSH_PORT:-2222}
HTTPS_PORT=${POSTEULEN_VM_HTTPS_PORT:-8443}

say() { printf '\n\e[1m==> %s\e[0m\n' "$*"; }
fail() { printf '\e[31mFehler:\e[0m %s\n' "$*" >&2; exit 1; }

command -v qemu-system-x86_64 >/dev/null || fail "qemu-system-x86_64 fehlt."
command -v xorriso >/dev/null || fail "xorriso fehlt."
[[ -r /dev/kvm && -w /dev/kvm ]] || fail "Kein Zugriff auf /dev/kvm."
if [[ $ARM64 == 1 ]]; then
  command -v qemu-system-aarch64 >/dev/null || fail "qemu-system-aarch64 fehlt (Paket qemu-system-arm)."
  [[ -r $AAVMF_CODE && -r $AAVMF_VARS ]] || fail "AAVMF-Firmware fehlt (Paket qemu-efi-aarch64)."
  [[ ${POSTEULEN_VM_MAIN:-1} != 0 ]] || fail "Der Umzug auf arm64 braucht das Hauptszenario (POSTEULEN_VM_MAIN nicht 0)."
fi
[[ -z $(git -C "$ROOT" status --porcelain -- .) ]] || echo "Hinweis: Nicht committete Änderungen werden NICHT getestet (nur HEAD)."

mkdir -p "$CACHE"
cd "$CACHE"

say "Debian-13-Cloud-Image prüfen"
curl --silent --show-error --fail --location --proto '=https' --proto-redir '=https' -o SHA512SUMS.new "$IMAGE_URL/SHA512SUMS"
fetch_image() {
  local image=$1 expected
  expected=$(awk -v f="$image" '$2 == f {print $1}' SHA512SUMS.new)
  [[ -n $expected ]] || fail "$image nicht in SHA512SUMS."
  if [[ ! -f $image ]] || [[ $(sha512sum "$image" | cut -d' ' -f1) != "$expected" ]]; then
    curl --silent --show-error --fail --location --proto '=https' --proto-redir '=https' -o "$image.part" "$IMAGE_URL/$image"
    [[ $(sha512sum "$image.part" | cut -d' ' -f1) == "$expected" ]] || fail "Prüfsumme von $image stimmt nicht."
    mv "$image.part" "$image"
  fi
  echo "$image geprüft (SHA-512)."
}
fetch_image "$IMAGE"
[[ $ARM64 == 1 ]] && fetch_image "$IMAGE_ARM64"
mv SHA512SUMS.new SHA512SUMS

[[ -f vm_key ]] || ssh-keygen -q -t ed25519 -N '' -f vm_key -C posteulen-vm-test
# Eigener Signaturschlüssel nur für Test-Tags (v0.6.1: Updates prüfen Signaturen standardmäßig).
[[ -f vm_sign_key ]] || ssh-keygen -q -t ed25519 -N '' -f vm_sign_key -C posteulen-vm-sign
# v1.5.1: Reste früherer Läufe (je bis zu 25 GB) entfernen – außer einer VM, die mit KEEP_VM=1
# noch läuft. Bleiben dürfen nur Image, Prüfsummen, Schlüssel und last-run.log.
for old in "$CACHE"/run.*; do
  [[ -d $old ]] || continue
  if [[ -f $old/qemu.pid ]] && kill -0 "$(cat "$old/qemu.pid")" 2>/dev/null; then continue; fi
  rm -rf -- "$old"
done
run_dir=$(mktemp -d "$CACHE/run.XXXXXX")
# Am Ende: VM beenden, Protokolle nach last-run.log, Laufordner löschen (mit KEEP_VM=1 bleibt
# beides bis zum nächsten Lauf stehen).
# shellcheck disable=SC2317 # wird über trap aufgerufen
finish() {
  local code=$?
  [[ ${KEEP_VM:-0} == 1 ]] && return
  if [[ -f $run_dir/qemu.pid ]]; then kill "$(cat "$run_dir/qemu.pid")" 2>/dev/null || true; fi
  cat "$run_dir"/scenario.log "$run_dir"/tor-only.log "$run_dir"/arm64.log >"$CACHE/last-run.log" 2>/dev/null || true
  # Bei einem Fehlschlag auch das Ende der VM-Konsole aufheben (der Laufordner wird gelöscht).
  if [[ $code -ne 0 && -f $run_dir/console.log ]]; then
    { echo '--- Ende der VM-Konsole ---'; tail -n 200 "$run_dir/console.log"; } >>"$CACHE/last-run.log"
  fi
  rm -rf -- "$run_dir"
}
trap finish EXIT

say "Test-Versionen aus HEAD bauen"
work="$run_dir/repo"
git clone --quiet --no-local "$ROOT" "$work"
# Die Test-Versionen vertrauen dem Testschlüssel statt dem Schlüssel des Auftraggebers.
printf 'vmtest namespaces="git" %s\n' "$(cut -d' ' -f1,2 "$CACHE/vm_sign_key.pub")" >"$work/deploy/allowed_signers"
git -C "$work" -c user.name=vmtest -c user.email=vmtest@invalid commit --quiet --allow-empty -am "VM-Test: Version 1"
version=$(sed -n "s/^export const VERSION = '\(.*\)';$/\1/p" "$work/shared/src/version.ts")
set_version() {
  sed -i "s/^export const VERSION = '.*';$/export const VERSION = '$1';/" "$work/shared/src/version.ts"
}
signed_tag() {
  git -C "$work" -c gpg.format=ssh -c "user.signingkey=$CACHE/vm_sign_key" \
    -c user.name=vmtest -c user.email=vmtest@invalid tag -s -m "PostEulen $1" "$1"
}
set_version "$version-vmtest.1"
git -C "$work" -c user.name=vmtest -c user.email=vmtest@invalid commit --quiet -am "VM-Test 1"
signed_tag "v$version-vmtest.1"
set_version "$version-vmtest.2"
git -C "$work" -c user.name=vmtest -c user.email=vmtest@invalid commit --quiet -am "VM-Test 2"
signed_tag "v$version-vmtest.2"
# Unsigniert (muss abgelehnt werden) und ein echt signiertes Tag unter falschem Namen – beide
# auf Version 1, damit sie sich vom dann installierten Stand (Version 2) unterscheiden.
git -C "$work" tag "v$version-vmtest.0" "v$version-vmtest.1^{commit}"
git -C "$work" update-ref "refs/tags/v$version-vmtest.00" "$(git -C "$work" rev-parse "refs/tags/v$version-vmtest.1")"
set_version "$version-vmtest.3"
next=$(($(find "$work/backend/migrations" -name '*.sql' | wc -l) + 1))
printf -- '-- Absichtlich kaputt (VM-Test: Rückfall).\nCREATE TABLE vmtest_broken (x INTEGER) STRICT;\nINSERT INTO gibt_es_nicht VALUES (1);\n' >"$work/backend/migrations/$(printf '%04d' "$next")_vmtest_broken.sql"
git -C "$work" add -A
git -C "$work" -c user.name=vmtest -c user.email=vmtest@invalid commit --quiet -m "VM-Test 3 (kaputt)"
signed_tag "v$version-vmtest.3"
# v1.4.1: ein Build, der scheitert (auf Version 2) – das Staging darf danach nicht liegen bleiben.
git -C "$work" checkout --quiet --detach "v$version-vmtest.2^{commit}"
set_version "$version-vmtest.4"
node -e 'const f=process.argv[1];const p=JSON.parse(require("fs").readFileSync(f,"utf8"));p.scripts.build="node scripts/build-images.ts && node -e \"process.exit(1)\"";require("fs").writeFileSync(f,JSON.stringify(p,null,2)+"\n")' "$work/web/package.json"
git -C "$work" -c user.name=vmtest -c user.email=vmtest@invalid commit --quiet -am "VM-Test 4 (Build kaputt)"
signed_tag "v$version-vmtest.4"
git -C "$work" checkout --quiet -
git -C "$work" bundle create --quiet "$run_dir/posteulen.bundle" --all
# Vorige Stufe: das neueste Release-Tag vor HEAD (SPEC 17.6: Update vom Tag der vorigen Stufe) –
# v3.3.4: nicht das Tag der geprüften Version selbst, falls HEAD es schon trägt.
previous=$(git -C "$ROOT" describe --tags --abbrev=0 --match 'v*' --exclude "v$version" HEAD 2>/dev/null || true)
echo "Vorige Stufe: ${previous:-keine}"

# v1.4.2: startet eine frische VM (neue Platte); eine laufende wird vorher beendet.
# v3.3.1: $1 = arm64 startet eine emulierte arm64-VM (UEFI, ohne KVM, entsprechend langsam).
# CPU-Modell Neoverse N1 (wie ARM-Server bei Hostern): mit „-cpu max“ übersetzte Node 26 in QEMU 10
# den TypeScript-Code mancher großer Dateien falsch (Syntaxfehler beim Start).
start_vm() {
  local arch=${1:-amd64} image=$IMAGE tries=60
  [[ $arch == arm64 ]] && image=$IMAGE_ARM64 tries=400
  if [[ -f $run_dir/qemu.pid ]]; then
    kill "$(cat "$run_dir/qemu.pid")" 2>/dev/null || true
    sleep 2
    rm -f "$run_dir/qemu.pid" "$run_dir/disk.qcow2" "$run_dir/qga.sock"
  fi
  qemu-img create -q -f qcow2 -b "$CACHE/$image" -F qcow2 "$run_dir/disk.qcow2" 20G
  mkdir -p "$run_dir/seed"
  cat >"$run_dir/seed/user-data" <<UD
#cloud-config
hostname: posteulen-vm
users:
  - name: debian
    sudo: ALL=(ALL) NOPASSWD:ALL
    shell: /bin/bash
    ssh_authorized_keys:
      - $(cat "$CACHE/vm_key.pub")
UD
  printf 'instance-id: posteulen-%s\nlocal-hostname: posteulen-vm\n' "$(date +%s)" >"$run_dir/seed/meta-data"
  xorriso -as mkisofs -quiet -output "$run_dir/seed.iso" -volid cidata -joliet -rock "$run_dir/seed" 2>/dev/null
  local -a machine=(qemu-system-x86_64 -machine 'q35,accel=kvm' -cpu host -smp 2
    -drive "file=$run_dir/seed.iso,media=cdrom")
  if [[ $arch == arm64 ]]; then
    cp "$AAVMF_VARS" "$run_dir/vars.fd"
    machine=(qemu-system-aarch64 -machine virt -cpu neoverse-n1 -accel 'tcg,thread=multi' -smp 4
      -drive "if=pflash,format=raw,readonly=on,file=$AAVMF_CODE" -drive "if=pflash,format=raw,file=$run_dir/vars.fd"
      -drive "file=$run_dir/seed.iso,if=virtio,format=raw,readonly=on")
  fi
  "${machine[@]}" -m 2048 -drive "file=$run_dir/disk.qcow2,if=virtio" \
    -netdev "user,id=n0,hostfwd=tcp:127.0.0.1:$SSH_PORT-:22,hostfwd=tcp:127.0.0.1:$HTTPS_PORT-:443" \
    -device virtio-net-pci,netdev=n0 -display none -serial "file:$run_dir/console.log" \
    -chardev "socket,path=$run_dir/qga.sock,server=on,wait=off,id=qga0" -device virtio-serial \
    -device virtserialport,chardev=qga0,name=org.qemu.guest_agent.0 \
    -daemonize -pidfile "$run_dir/qemu.pid"
  for _ in $(seq 1 "$tries"); do ssh_vm true 2>/dev/null && break; sleep 3; done
  ssh_vm true || fail "VM per SSH nicht erreichbar (Ende der Konsole in $CACHE/last-run.log)."
  echo "VM läuft."
}

ssh_vm() {
  ssh -q -i "$CACHE/vm_key" -p "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    -o ConnectTimeout=5 -o BatchMode=yes debian@127.0.0.1 "$@"
}

status=0
# v1.4.2: POSTEULEN_VM_MAIN=0 überspringt das Hauptszenario (nur die Tor-only-VM).
if [[ ${POSTEULEN_VM_MAIN:-1} != 0 ]]; then
  say "VM starten"
  start_vm

  say "Szenario in der VM"
  # v1.2.1: nach /var/tmp (Festplatte) – /tmp ist in Debian 13 ein RAM-Dateisystem und für das
  # Bundle mit allen Bildern zu klein.
  scp -q -i "$CACHE/vm_key" -P "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    "$run_dir/posteulen.bundle" "$ROOT/deploy/test/vm-scenario.sh" debian@127.0.0.1:/var/tmp/
  set +e
  kit_flag=''
  [[ $ARM64 == 1 ]] && kit_flag=umzug
  ssh_vm "sudo bash /var/tmp/vm-scenario.sh '$version' '$previous' '$kit_flag'" 2>&1 | tee "$run_dir/scenario.log"
  status=${PIPESTATUS[0]}
  set -e
  if [[ $ARM64 == 1 ]]; then
    scp -q -r -i "$CACHE/vm_key" -P "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
      debian@127.0.0.1:/var/tmp/umzug "$run_dir/umzug" || { echo "✘ Paket für den Umzug auf arm64 fehlt."; status=1; }
  fi

  say "Zugriff von außen (Host → VM)"
  if curl --silent --insecure --max-time 10 --resolve "posteulen.test:$HTTPS_PORT:127.0.0.1" "https://posteulen.test:$HTTPS_PORT/api/health" | grep -q '"status":"ok"'; then
    echo "✔ Von außen erreichbar."
    ssh_vm "sudo systemctl stop posteulen; sleep 1" >/dev/null
    curl --silent --insecure --max-time 10 --resolve "posteulen.test:$HTTPS_PORT:127.0.0.1" "https://posteulen.test:$HTTPS_PORT/api/health" >/dev/null || true
    ssh_vm "sudo systemctl start posteulen; sleep 2"
    if ssh_vm "sudo journalctl -u caddy -u posteulen -u posteulen-panel --no-pager" | grep -q '10\.0\.2\.2'; then
      echo "✘ Die IP-Adresse des Clients steht im Journal (SPEC 2.2)."
      status=1
    else
      echo "✔ Keine Client-IP im Journal, auch nicht bei einem Proxy-Fehler."
    fi
  else
    echo "✘ Von außen nicht erreichbar."
    status=1
  fi
fi

if [[ ${POSTEULEN_VM_TOR_ONLY:-1} != 0 ]]; then
  say "Zweite, frische VM: Installation nur im Tor-Netz"
  start_vm
  scp -q -i "$CACHE/vm_key" -P "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    "$run_dir/posteulen.bundle" "$ROOT/deploy/test/vm-tor-only.sh" debian@127.0.0.1:/var/tmp/
  set +e
  ssh_vm "sudo bash /var/tmp/vm-tor-only.sh '$version'" 2>&1 | tee "$run_dir/tor-only.log"
  [[ ${PIPESTATUS[0]} -eq 0 ]] || status=1
  set -e
fi

# v3.3.1: Umzug auf einen arm64-Server – und eine dort geschriebene Datenbank zurück auf amd64.
if [[ $ARM64 == 1 && -d $run_dir/umzug ]]; then
  say "Emulierte arm64-VM: Umzug vom amd64-Server (dauert mehrere Stunden)"
  start_vm arm64
  scp -q -r -i "$CACHE/vm_key" -P "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    "$run_dir/posteulen.bundle" "$ROOT/deploy/test/vm-arm64.sh" "$run_dir/umzug" debian@127.0.0.1:/var/tmp/
  rm -rf "$run_dir/umzug"
  set +e
  ssh_vm "sudo bash /var/tmp/vm-arm64.sh '$version'" 2>&1 | tee "$run_dir/arm64.log"
  [[ ${PIPESTATUS[0]} -eq 0 ]] || status=1
  set -e
  if scp -q -i "$CACHE/vm_key" -P "$SSH_PORT" -o IdentitiesOnly=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
    debian@127.0.0.1:/var/tmp/arm64.sqlite "$run_dir/arm64.sqlite" &&
    node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.argv[1],{readOnly:true});const r=d.prepare('PRAGMA integrity_check').get();const n=d.prepare('SELECT count(*) AS n FROM users').get().n;process.exit(Object.values(r)[0]==='ok'&&n>0?0:1)" "$run_dir/arm64.sqlite"; then
    echo "✔ Datenbank des arm64-Servers auf amd64 lesbar (integrity_check, Konten da)." | tee -a "$run_dir/arm64.log"
  else
    echo "✘ Datenbank des arm64-Servers auf amd64 nicht lesbar." | tee -a "$run_dir/arm64.log"
    status=1
  fi
fi

echo
echo "Protokoll: $CACHE/last-run.log"
[[ $status -eq 0 ]] && echo "VM-TEST BESTANDEN" || echo "VM-TEST FEHLGESCHLAGEN"
exit "$status"
