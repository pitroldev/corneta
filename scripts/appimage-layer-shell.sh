#!/bin/bash
# Corneta opens gtk-layer-shell only where it exists, so linuxdeploy does not see that the AppImage needs it.
set -euo pipefail
library=$(ldconfig -p | awk '/libgtk-layer-shell\.so\.0 / { path = $NF } END { print path }')
[[ -f "$library" ]] || { echo 'Install libgtk-layer-shell0 to package the AppImage.' >&2; exit 1; }
printf '{"bundle":{"linux":{"appimage":{"files":{"/usr/lib/libgtk-layer-shell.so.0":"%s"}}}}}\n' "$library"
