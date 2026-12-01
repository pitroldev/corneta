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
export CORNETA_RECORDING_VOLUME_DIR="$mount/Recordings"
check() {
  CORNETA_RECORDING_VOLUME_MODE="$1" cargo test --locked --manifest-path src-tauri/Cargo.toml \
    --lib -- --ignored --exact recorder::tests::mounted_recording_volume --nocapture
}
for filesystem in APFS ExFAT; do
  image="$work/$filesystem.dmg"
  mkdir -p "$mount"
  hdiutil create -size 128m -fs "$filesystem" -volname CORNETACI -type UDRW "$image"
  hdiutil attach -readwrite -nobrowse -mountpoint "$mount" "$image"
  mounted=true
  mkdir "$CORNETA_RECORDING_VOLUME_DIR"
  echo 'user file' > "$CORNETA_RECORDING_VOLUME_DIR/.corneta-write-test"
  echo 'previous recording' > "$CORNETA_RECORDING_VOLUME_DIR/corneta-teste.mp4"
  check writable
  hdiutil detach "$mount"
  mounted=false
  check offline
  mkdir -p "$mount"
  hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$image"
  mounted=true
  check readonly
  hdiutil detach "$mount"
  mounted=false
  echo "Verified writable, offline and read-only $filesystem recording storage."
done
