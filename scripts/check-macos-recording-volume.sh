#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin && ${CORNETA_CONTRIBUTOR:-} == 1 && ${RUNNER_ENVIRONMENT:-} == github-hosted ]] || exit 1
work=$(mktemp -d "${RUNNER_TEMP:?}/corneta-volume.XXXXXXXX")
mount="$work/mount"
mounted=false
cleanup() {
  if [[ $mounted == true ]]; then hdiutil detach "$mount" || return 1; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
mkdir "$mount"
hdiutil create -size 128m -fs HFS+ -volname 'Corneta CI' -type UDRW "$work/disk.dmg"
export CORNETA_RECORDING_VOLUME_DIR="$mount/Recordings"
check() {
  CORNETA_RECORDING_VOLUME_MODE="$1" cargo test --locked --manifest-path src-tauri/Cargo.toml \
    --lib -- --ignored --exact recorder::tests::mounted_recording_volume --nocapture
}
hdiutil attach -readwrite -nobrowse -mountpoint "$mount" "$work/disk.dmg"
mounted=true
mkdir "$CORNETA_RECORDING_VOLUME_DIR"
echo 'user file' > "$CORNETA_RECORDING_VOLUME_DIR/.corneta-write-test"
echo 'previous recording' > "$CORNETA_RECORDING_VOLUME_DIR/corneta-teste.mp4"
check writable
hdiutil detach "$mount"
mounted=false
check offline
mkdir -p "$mount"
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$work/disk.dmg"
mounted=true
check readonly
