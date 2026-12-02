#!/bin/bash
set -euo pipefail
work=$(mktemp -d "${TMPDIR:-/tmp}/corneta-dmg-test.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
app="$work/Corneta Contributor.app"
output="$work/Contributor.dmg"
mkdir -p "$app/Contents/MacOS" "$work/temp"
export TMPDIR="$work/temp"
export attempts="$work/attempts"

ditto() { cp -R "$1" "$2"; }
sleep() { :; }
hdiutil() {
  local candidate="${!#}"
  [[ ! -e "$candidate" ]] || return 99
  echo attempt >> "$attempts"
  if [[ "$scenario" == permanent ]]; then
    echo 'hdiutil: create failed - Permission denied' >&2
    return 1
  fi
  if [[ "$scenario" == busy || $(wc -l < "$attempts") -eq 1 ]]; then
    echo partial > "$candidate"
    echo 'hdiutil: create failed - Resource busy' >&2
    return 16
  fi
  echo complete > "$candidate"
}
export -f ditto sleep hdiutil

check() {
  export scenario=$1
  local expected_status=$2 expected_attempts=$3 status=0
  : > "$attempts"
  bash scripts/create-macos-dmg.sh "$app" "$output" > "$work/log" 2>&1 || status=$?
  if [[ "$status" != "$expected_status" || $(wc -l < "$attempts") -ne "$expected_attempts" ]]; then
    cat "$work/log" >&2
    echo "Unexpected status or attempt count for $scenario." >&2
    return 1
  fi
}

check permanent 1 1
[[ ! -e "$output" ]]
check busy 16 3
[[ ! -e "$output" ]]
check recover 0 2
[[ $(cat "$output") == complete ]]
check existing 1 0
[[ $(cat "$output") == complete ]]
[[ -z $(find "$TMPDIR" -mindepth 1 -print) && -z $(find "$work" -name '.corneta-dmg.*' -print) ]]
echo 'DMG creation recovered from a busy service and preserved permanent failures.'
