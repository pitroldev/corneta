#!/bin/bash
set -euo pipefail
: "${XDG_CACHE_HOME:?Missing the isolated Tauri cache}"
case "$(uname -m)" in
  aarch64)
    arch=aarch64
    runtime_id=657373827
    runtime_sha=9a72a744d221576c9347ec074243acc5c3c7568896b12714e0e82e9f0bf47900
    apprun_sha=072f17c0895a85c490282fe5395c5007e5fc75da727e553b3b8fb680feb11578
    deploy_sha=556ab80baa98e600aa80f0dcedfb70bca0e1ce7e9f147fb345be3fcc3e91b2b1
    plugin_id=817810337
    plugin_sha=158b3310cc30fbebd934accc0d14a4975125882ad45a52623b7d8bccb0be7d7d
    ;;
  x86_64)
    arch=x86_64
    runtime_id=657374641
    runtime_sha=617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46
    apprun_sha=f30140a43a0a59e46db21bdefdf749b9e9f2c6946e92afabbacf98b8ae73fb4f
    deploy_sha=36a2d7e274d12e1050d0e9ecfe11d339ed54720b2bec464c286d53f8b07f5c62
    plugin_id=817812036
    plugin_sha=31e9f25d8f6169cd27cf443facf36232f95a47dd890b007adcda375cacc1b098
    ;;
  *) echo 'Unsupported AppImage architecture.' >&2; exit 1 ;;
esac

cache="$XDG_CACHE_HOME/tauri"
mkdir -p -- "$cache"
work=$(mktemp -d "$XDG_CACHE_HOME/appimage-tools.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
fetch() {
  local url=$1 name=$2 checksum=$3
  curl --fail --location --silent --show-error --retry 3 --max-time 180 \
    --proto '=https' --proto-redir '=https' --header 'Accept: application/octet-stream' \
    --output "$work/$name" "$url"
  printf '%s  %s\n' "$checksum" "$work/$name" | sha256sum --check
  install -m 755 -- "$work/$name" "$cache/$name"
}

# Tauri CLI 2.12.4 uses these exact cache names and patches the linuxdeploy header.
mirror=https://github.com/tauri-apps/binary-releases/releases/download
fetch "$mirror/apprun-old/AppRun-$arch" "AppRun-$arch" "$apprun_sha"
fetch "$mirror/linuxdeploy-07333c6/linuxdeploy-$arch.AppImage" \
  "linuxdeploy-07333c6-$arch.AppImage" "$deploy_sha"
fetch "https://api.github.com/repos/linuxdeploy/linuxdeploy-plugin-appimage/releases/assets/$plugin_id" \
  linuxdeploy-plugin-appimage.AppImage "$plugin_sha"
fetch "https://api.github.com/repos/AppImage/type2-runtime/releases/assets/$runtime_id" \
  "runtime-$arch" "$runtime_sha"
