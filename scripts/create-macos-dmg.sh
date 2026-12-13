#!/bin/bash
set -euo pipefail
app=${1:?Expected an application bundle}
output=${2:?Expected the destination DMG path}
[[ -d "$app/Contents/MacOS" && "$app" == *.app && "$output" == *.dmg ]] || exit 1
[[ ! -e "$output" && ! -L "$output" ]] || { echo "DMG destination already exists: $output" >&2; exit 1; }
image=$(mktemp -d "${TMPDIR:-/tmp}/corneta-image.XXXXXXXX")
trap 'rm -rf -- "$image"' EXIT
work=$(mktemp -d "$(dirname "$output")/.corneta-dmg.XXXXXXXX")
trap 'rm -rf -- "$image" "$work"' EXIT
ditto "$app" "$image/$(basename "$app")"
ln -s /Applications "$image/Applications"

# A busy disk-image service can leave a partial file even on a fresh hosted runner.
for attempt in 1 2 3; do
  candidate="$work/$attempt.dmg"
  if LC_ALL=C hdiutil create -format UDZO -volname Corneta -srcfolder "$image" "$candidate" 2>"$work/stderr"; then
    cat "$work/stderr" >&2
    mv -n "$candidate" "$output"
    [[ ! -e "$candidate" && -f "$output" ]] || { echo "Could not install DMG at $output" >&2; exit 1; }
    exit 0
  else
    status=$?
  fi
  cat "$work/stderr" >&2
  if [[ "$attempt" == 3 ]] || ! grep -Fxq 'hdiutil: create failed - Resource busy' "$work/stderr"; then
    exit "$status"
  fi
  rm -f -- "$candidate"
  echo "Disk image service is busy. Retrying DMG creation ($attempt/2)." >&2
  sleep "$((attempt * 2))"
done
