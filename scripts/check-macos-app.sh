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
  xcrun vtool -arch "$arch" -show-build "$binary" | awk -v binary="$name" '
    $1 == "cmd" { command = $2 }
    (command == "LC_BUILD_VERSION" && $1 == "minos") ||
    (command == "LC_VERSION_MIN_MACOSX" && $1 == "version") {
      print "Minimum macOS for " binary ": " $2
      split($2, v, ".")
      found = 1
      if (v[1] > 14 || (v[1] == 14 && (v[2] + 0 > 0 || v[3] + 0 > 0))) bad = 1
    }
    END { exit !found || bad }
  ' || { echo "Unsupported deployment target: $name" >&2; exit 1; }
done
plutil -lint "$app/Contents/Resources/"{pt-BR,es}.lproj/InfoPlist.strings
node scripts/check-bundle.mjs --macos-app "$app"

ffmpeg="$app/Contents/MacOS/ffmpeg"
encoders=$("$ffmpeg" -hide_banner -encoders | awk '{print $2}')
for codec in libx264 libx265 libsvtav1 h264_videotoolbox hevc_videotoolbox aac; do
  grep -Fxq "$codec" <<< "$encoders" || { echo "Missing packaged encoder: $codec" >&2; exit 1; }
done
outputs=$("$ffmpeg" -hide_banner -protocols | awk '/^Output:/ { output = 1; next } output { print $1 }')
for protocol in rtmp rtmps; do
  grep -Fxq "$protocol" <<< "$outputs" || { echo "Missing output protocol: $protocol" >&2; exit 1; }
done
# Exercise both sides of a pipe through the shipped launchers without opening any network destination.
"$ffmpeg" -nostdin -v error -f lavfi -i testsrc2=size=160x90:rate=10 -f lavfi -i sine=frequency=440 \
  -t 0.5 -c:v libx264 -pix_fmt yuv420p -c:a aac -f flv -flvflags no_duration_filesize pipe:1 |
  "$ffmpeg" -nostdin -v error -xerror -i pipe:0 -map 0:v:0 -map 0:a:0 -f null -
