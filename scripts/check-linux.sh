#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Linux && ${CORNETA_CONTRIBUTOR:-} == 1 && $(id -u) != 0 ]] || {
  echo 'Use a disposable unprivileged Linux Contributor checkout.' >&2
  exit 1
}
export PATH="$PWD/.artifacts/media-tools:$PATH"
export CARGO_TARGET_DIR="$PWD/.artifacts/contributor/target"
export LIBGL_ALWAYS_SOFTWARE=1
export APPIMAGE_EXTRACT_AND_RUN=1
work=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/corneta-linux-check.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT

pnpm contrib:app:build
layer_shell=$(bash scripts/appimage-layer-shell.sh)
node node_modules/@tauri-apps/cli/tauri.js bundle --bundles deb appimage \
  --config src-tauri/tauri.contributor.conf.json \
  --config '{"bundle":{"active":true,"createUpdaterArtifacts":false}}' \
  --config "$layer_shell"
shopt -s nullglob
packages=("$CARGO_TARGET_DIR"/release/bundle/deb/*.deb)
images=("$CARGO_TARGET_DIR"/release/bundle/appimage/*.AppImage)
[[ ${#packages[@]} == 1 ]] || { echo 'Expected one Contributor Debian package.' >&2; exit 1; }
[[ ${#images[@]} == 1 ]] || { echo 'Expected one Contributor AppImage.' >&2; exit 1; }
[[ $(dpkg-deb -f "${packages[0]}" Package) == corneta-contributor ]]
[[ $(dpkg-deb -f "${packages[0]}" Architecture) == "$(dpkg --print-architecture)" ]]
dpkg-deb -x "${packages[0]}" "$work/installed"
binaries="$work/installed/usr/bin"
notices="$work/installed/usr/lib/Corneta Contributor/third-party"
[[ ! -e "$binaries/ffmpeg" && ! -e "$binaries/mediamtx" ]] || {
  echo 'The Corneta package includes an unnamespaced media tool.' >&2
  exit 1
}
for file in FFmpeg-LICENSE.txt FFmpeg-buildconf.txt MediaMTX-LICENSE.txt sources/inventory.txt; do
  [[ -s "$notices/$file" ]] || { echo "Missing packaged media notice: $file" >&2; exit 1; }
done
for file in corneta corneta-ffmpeg corneta-ffmpeg-core corneta-mediamtx corneta-mediamtx-core; do
  [[ -x "$binaries/$file" ]] || { echo "Missing packaged executable: $file" >&2; exit 1; }
done
"$binaries/corneta-ffmpeg" -version
"$binaries/corneta-mediamtx" --version
python3 scripts/check-media-sidecar.py "$binaries/corneta-ffmpeg"
[[ $(dpkg-deb -f "${packages[0]}" Recommends) == *libgtk-layer-shell0* ]]
( cd "$work"; "${images[0]}" --appimage-extract usr/lib/libgtk-layer-shell.so.0 >/dev/null )
[[ -f "$work/squashfs-root/usr/lib/libgtk-layer-shell.so.0" ]] || {
  echo 'The AppImage cannot keep the chat over a game on Wayland.' >&2
  exit 1
}
dbus-run-session -- xvfb-run -a bash scripts/check-linux-window.sh "$binaries/corneta" x11
dbus-run-session -- bash scripts/check-linux-window.sh "$binaries/corneta" wayland
dbus-run-session -- xvfb-run -a bash scripts/check-linux-window.sh "${images[0]}" x11
dbus-run-session -- bash scripts/check-linux-window.sh "${images[0]}" wayland

cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path src-tauri/Cargo.toml --all-targets
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib -- --ignored \
  --skip authenticated_obs_loopback --skip contributor_secret_service_round_trip \
  --skip portal_dispatches_only_actions_from_its_session_and_stops_after_close \
  --skip the_tray_exists_only_while_the_desktop_draws_it --test-threads=1
test_executable=$(cargo test --locked --manifest-path src-tauri/Cargo.toml --lib --no-run --message-format=json |
  python3 -c 'import json, sys; [path] = [item["executable"] for item in map(json.loads, sys.stdin) if item.get("target", {}).get("name") == "corneta_lib" and item.get("executable")]; print(path)')
GDK_BACKEND=x11 xvfb-run -a bash scripts/check-linux-keyring.sh "$test_executable"
dbus-run-session -- "$test_executable" --ignored --exact \
  shortcut::portal::tests::portal_dispatches_only_actions_from_its_session_and_stops_after_close
dbus-run-session -- xvfb-run -a "$test_executable" --ignored --exact \
  linux_desktop::tests::the_tray_exists_only_while_the_desktop_draws_it
QT_QPA_PLATFORM=xcb dbus-run-session -- xvfb-run -a python3 scripts/check-linux-obs.py "$test_executable" "$binaries"
