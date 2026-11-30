#!/bin/bash
set -euo pipefail
app=${1:?Expected a macOS application bundle}
plist="$app/Contents/Info.plist"
main=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$plist")
minimum=$(/usr/libexec/PlistBuddy -c 'Print :LSMinimumSystemVersion' "$plist")
[[ "$minimum" == "14.0" && "$main" == corneta ]] || { echo 'Unexpected macOS executable or deployment target.' >&2; exit 1; }
arch=$(uname -m)
for name in "$main" ffmpeg ffmpeg-core mediamtx mediamtx-core; do
  binary="$app/Contents/MacOS/$name"
  [[ -x "$binary" ]] || { echo "Missing executable: $name" >&2; exit 1; }
  lipo "$binary" -verify_arch "$arch"
  # A third-party binary can require a newer OS than the app's declared minimum.
  xcrun vtool -arch "$arch" -show-build "$binary" | awk '
    $1 == "minos" || $1 == "version" {
      split($2, v, ".")
      found = 1
      if (v[1] > 14 || (v[1] == 14 && (v[2] + 0 > 0 || v[3] + 0 > 0))) bad = 1
    }
    END { exit !found || bad }
  ' || { echo "Unsupported deployment target: $name" >&2; exit 1; }
done
plutil -lint "$app/Contents/Resources/pt-BR.lproj/InfoPlist.strings"
node scripts/check-bundle.mjs --macos-app "$app"
