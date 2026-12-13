#!/bin/bash
set -euo pipefail
image=${1:?Expected the Contributor DMG}
mount=${2:?Expected an empty mount directory}
for attempt in 1 2 3; do
  if message=$(LC_ALL=C hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$image" 2>&1); then
    printf '%s\n' "$message"
    exit 0
  else
    status=$?
  fi
  printf '%s\n' "$message" >&2
  if [[ $attempt == 3 ]] || ! grep -Fxq 'hdiutil: attach failed - Resource temporarily unavailable' <<< "$message"; then
    exit "$status"
  fi
  # A failed attach can leave a volume mounted. Retry only with an empty mount point.
  if [[ -d "$mount" ]]; then rmdir "$mount" || exit "$status"; fi
  mkdir "$mount"
  sleep "$((attempt * 2))"
done
