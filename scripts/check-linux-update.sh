#!/bin/bash
set -euo pipefail
if [[ $(uname -s) != Linux || $(id -u) == 0 || ${CORNETA_CONTRIBUTOR:-} != 1 ]]; then
  echo 'Run the signed update rehearsal as an unprivileged user in a disposable Linux checkout.' >&2
  exit 1
fi
shopt -s nullglob
for env_file in .env* web/.env*; do
  if [[ $env_file != .env.example && $env_file != web/.env.example ]]; then
    echo 'The rehearsal requires a checkout without local environment files.' >&2
    exit 1
  fi
done
if dpkg-query -W corneta >/dev/null 2>&1 || [[ -e /usr/bin/corneta ]]; then
  echo 'The rehearsal requires a disposable machine without Corneta installed.' >&2
  exit 1
fi
command -v WebKitWebDriver >/dev/null
sudo -n true

work=$(mktemp -d "${RUNNER_TEMP:-/tmp}/corneta-update.XXXXXXXX")
arch=$(uname -m)
original=(package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml src-tauri/Cargo.lock)
installed=false
for config in "${original[@]}"; do
  install -D "$config" "$work/original/$config"
done
cleanup() {
  local status=$?
  for config in "${original[@]}"; do
    cp -- "$work/original/$config" "$config" || status=1
  done
  if [[ $installed == true ]] && dpkg-query -W corneta >/dev/null 2>&1; then
    sudo -n dpkg --purge corneta || status=1
  fi
  rm -rf -- "$work"
  exit "$status"
}
trap cleanup EXIT

test_key="$work/update.key"
node node_modules/@tauri-apps/cli/tauri.js signer generate --ci --password '' --write-keys "$test_key" > "$work/signer.log"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -sha256 \
  -subj '/CN=Corneta disposable update CA' -addext 'basicConstraints=critical,CA:TRUE' \
  -keyout "$work/ca.key" -out "$work/ca.crt" > "$work/openssl.log" 2>&1
openssl req -new -newkey rsa:2048 -nodes -subj '/CN=127.0.0.1' \
  -keyout "$work/server.key" -out "$work/server.csr" >> "$work/openssl.log" 2>&1
printf 'subjectAltName=IP:127.0.0.1\nextendedKeyUsage=serverAuth\n' > "$work/server.ext"
openssl x509 -req -in "$work/server.csr" -CA "$work/ca.crt" -CAkey "$work/ca.key" \
  -CAcreateserial -days 1 -extfile "$work/server.ext" -out "$work/server.crt"

# AppImage tools cache extracted runtimes under TMPDIR.
export TMPDIR="$work"
export TELEMETRY_DISABLED=1 VITE_TELEMETRY_DISABLED=1
export CARGO_TARGET_DIR="$PWD/.artifacts/contributor/target"
signing_key=$(cat "$test_key")
for version in 0.91.101 0.91.102; do
  python3 - "$work" "$version" <<'PY'
import json
from pathlib import Path
import re
import sys

scratch, version = Path(sys.argv[1]), sys.argv[2]
for filename in ("package.json", "src-tauri/tauri.conf.json"):
    path = Path(filename)
    data = json.loads((scratch / "original" / path).read_text())
    data["version"] = version
    if path.name == "tauri.conf.json":
        updater = data["plugins"]["updater"]
        updater["endpoints"] = ["https://127.0.0.1:19443/latest.json"]
        updater["pubkey"] = (scratch / "update.key.pub").read_text().strip()
    path.write_text(json.dumps(data, indent=2) + "\n")

for filename, pattern in (
    ("Cargo.toml", r'(?m)^()version = "[^"]+"'),
    ("Cargo.lock", r'(?m)^(name = "corneta"\n)version = "[^"]+"'),
):
    path = Path("src-tauri") / filename
    contents = (scratch / "original" / path).read_text()
    updated, count = re.subn(pattern, r'\g<1>' + f'version = "{version}"', contents)
    if count != 1:
        raise RuntimeError(f"Could not pin the fixture version in {filename}")
    path.write_text(updated)
PY
  mkdir "$work/$version"
  env -u CORNETA_CONTRIBUTOR -u VITE_CONTRIBUTOR pnpm build:release
  env -u CORNETA_CONTRIBUTOR -u VITE_CONTRIBUTOR \
    TAURI_SIGNING_PRIVATE_KEY="$signing_key" TAURI_SIGNING_PRIVATE_KEY_PASSWORD='' \
    RUNNER_TEMP="$work/$version" RELEASE_TAG="v$version" bash scripts/package-linux-release.sh
done

installed=true
sudo -n apt-get install -y --no-install-recommends "$work/0.91.101/linux-distribution/Corneta_0.91.101_$arch.deb"
mkdir "$work/elevation"
# A hosted runner has no graphical privilege agent. Exercise the native sudo fallback.
for gui in pkexec zenity kdialog; do
  printf '#!/bin/sh\nexit 1\n' > "$work/elevation/$gui"
  chmod 755 "$work/elevation/$gui"
done
PATH="$work/elevation:$PATH" python3 scripts/check-linux-update.py "$work" "$arch"
