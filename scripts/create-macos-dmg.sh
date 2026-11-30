#!/bin/bash
set -euo pipefail
app=${1:?Expected an application bundle}
output=${2:?Expected the destination DMG path}
[[ -d "$app/Contents/MacOS" && "$app" == *.app && "$output" == *.dmg ]] || exit 1
image=$(mktemp -d "${TMPDIR:-/tmp}/corneta-image.XXXXXXXX")
trap 'rm -rf -- "$image"' EXIT
ditto "$app" "$image/$(basename "$app")"
ln -s /Applications "$image/Applications"
hdiutil create -format UDZO -volname Corneta -srcfolder "$image" "$output"
