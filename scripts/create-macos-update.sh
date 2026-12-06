#!/bin/bash
set -euo pipefail
app=${1:?Expected an application bundle}
version=${2:?Expected an application version}
[[ "$app" == *.app && -f "$app/Contents/Info.plist" ]] || exit 1

# The updater strips the first path component when it installs the archive.
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$app.tar.gz" -C "$(dirname "$app")" "$(basename "$app")"
node node_modules/@tauri-apps/cli/tauri.js signer sign --app-version "$version" "$app.tar.gz"
