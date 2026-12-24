#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Linux && $(id -u) != 0 ]] || { echo 'Use a disposable unprivileged Linux user.' >&2; exit 1; }
app=$(realpath "$1")
backend=$2
profile=$(mktemp -d "${TMPDIR:-/tmp}/corneta-linux-window.XXXXXXXX")
app_pid= compositor_pid=
cleanup() {
  if [[ -n "$app_pid" ]]; then kill -- "-$app_pid" 2>/dev/null || true; wait "$app_pid" 2>/dev/null || true; fi
  if [[ -n "$compositor_pid" ]]; then kill "$compositor_pid" 2>/dev/null || true; wait "$compositor_pid" 2>/dev/null || true; fi
  rm -rf -- "$profile"
}
trap cleanup EXIT
export HOME="$profile" XDG_DATA_HOME="$profile/data" XDG_CONFIG_HOME="$profile/config" XDG_CACHE_HOME="$profile/cache"
export XDG_RUNTIME_DIR="$profile" NO_AT_BRIDGE=1 LIBGL_ALWAYS_SOFTWARE=1
case "$backend" in
  x11)
    export GDK_BACKEND=x11
    unset WAYLAND_DISPLAY
    ;;
  wayland)
    export GDK_BACKEND=wayland WAYLAND_DISPLAY=wayland-corneta WAYLAND_DEBUG=client
    unset DISPLAY
    weston --backend=headless --renderer=pixman --socket="$WAYLAND_DISPLAY" --idle-time=0 --no-config > "$profile/compositor.log" 2>&1 &
    compositor_pid=$!
    for ((attempt=0; attempt<80; attempt++)); do
      [[ -S "$XDG_RUNTIME_DIR/$WAYLAND_DISPLAY" ]] && break
      kill -0 "$compositor_pid" 2>/dev/null || { tail -30 "$profile/compositor.log"; exit 1; }
      sleep 0.25
    done
    [[ -S "$XDG_RUNTIME_DIR/$WAYLAND_DISPLAY" ]] || { tail -30 "$profile/compositor.log"; exit 1; }
    ;;
  *) echo 'Expected x11 or wayland.' >&2; exit 1 ;;
esac

setsid "$app" > "$profile/app.log" 2>&1 &
app_pid=$!
for ((attempt=0; attempt<80; attempt++)); do
  if [[ "$backend" == x11 ]]; then
    if [[ "$app" == *.AppImage ]]; then
      xdotool search --onlyvisible --name Corneta >/dev/null 2>&1 && break
    else
      xdotool search --onlyvisible --pid "$app_pid" --name Corneta >/dev/null 2>&1 && break
    fi
  elif grep -Eq 'xdg_surface[@#][0-9]+\.ack_configure' "$profile/app.log" &&
       grep -Eq 'wl_surface[@#][0-9]+\.attach\(wl_buffer' "$profile/app.log"; then
    break
  fi
  kill -0 "$app_pid" 2>/dev/null || { tail -30 "$profile/app.log"; exit 1; }
  sleep 0.25
done
if (( attempt == 80 )); then tail -30 "$profile/app.log"; exit 1; fi
echo "The packaged Contributor window displayed on $backend."

page_process() { pgrep -g "$app_pid" -f WebKitWebProcess || true; }
ended=$(page_process)
[[ -n "$ended" ]] || { echo 'The window has no page process.' >&2; exit 1; }
kill -KILL $ended
for ((attempt=0; attempt<60; attempt++)); do
  current=$(page_process)
  [[ -n "$current" && "$current" != "$ended" ]] && break
  sleep 0.25
done
if (( attempt == 60 )); then
  echo 'The window stayed frozen after its page process ended.' >&2
  exit 1
fi
echo "The window loaded its page again on $backend."
