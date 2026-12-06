#!/bin/bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export mount="$work/mount dir" image="$work/Contributor.dmg" calls="$work/attempts"
mkdir "$mount"

hdiutil() {
  [[ $# == 6 && "$1" == attach && "$2" == -readonly && "$3" == -nobrowse &&
     "$4" == -mountpoint && "$5" == "$mount" && "$6" == "$image" && "$LC_ALL" == C ]] || return 2
  echo attempt >> "$calls"
  case "$scenario" in
    success) return 0 ;;
    recover) if [[ $(wc -l < "$calls") -eq 3 ]]; then return 0; fi ;;
    permanent) echo 'hdiutil: attach failed - no mountable file systems' >&2; return 7 ;;
    partial) touch "$mount/volume contents" ;;
  esac
  echo 'hdiutil: attach failed - Resource temporarily unavailable' >&2
  return 7
}
sleep() { :; }
export -f hdiutil sleep

check() {
  export scenario="$1"
  local status=0
  : > "$calls"
  bash scripts/attach-contributor-dmg.sh "$image" "$mount" > "$work/log" 2>&1 || status=$?
  if [[ $status != "$2" || $(wc -l < "$calls") -ne $3 ]]; then
    cat "$work/log" >&2
    echo "Unexpected attach result for $scenario: status $status after $(wc -l < "$calls") attempts." >&2
    exit 1
  fi
}
check success 0 1
check recover 0 3
check permanent 7 1
check exhausted 7 3
check partial 7 1
[[ -f "$mount/volume contents" ]]
echo 'Verified Contributor DMG attach retries and failure handling.'
