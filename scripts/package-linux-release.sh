#!/bin/bash
set -euo pipefail
: "${RELEASE_TAG:?Missing release tag}" "${RUNNER_TEMP:?Expected an ephemeral release runner}"
: "${TAURI_SIGNING_PRIVATE_KEY:?Missing updater signing key}"
version=$(node -p 'require("./src-tauri/tauri.conf.json").version')
[[ "$RELEASE_TAG" == "v$version" ]] || { echo 'Release tag and bundle version differ.' >&2; exit 1; }
case "$(uname -m)" in
  aarch64) arch=aarch64; deb_arch=arm64; image_arch=aarch64; elf_machine=AArch64 ;;
  x86_64) arch=x86_64; deb_arch=amd64; image_arch=amd64; elf_machine='Advanced Micro Devices X86-64' ;;
  *) echo 'Unsupported release architecture.' >&2; exit 1 ;;
esac

work=$(mktemp -d "$RUNNER_TEMP/corneta-linux-release.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
export APPIMAGE_EXTRACT_AND_RUN=1 LC_ALL=C
export XDG_CACHE_HOME="$work/cache"
env -u TAURI_SIGNING_PRIVATE_KEY -u TAURI_SIGNING_PRIVATE_KEY_PASSWORD \
  bash scripts/prepare-appimage-tools.sh
runtime="$XDG_CACHE_HOME/tauri/runtime-$arch"
cli=node_modules/@tauri-apps/cli/tauri.js
layer_shell=$(bash scripts/appimage-layer-shell.sh)
env -u TAURI_SIGNING_PRIVATE_KEY -u TAURI_SIGNING_PRIVATE_KEY_PASSWORD \
  LDAI_RUNTIME_FILE="$runtime" node "$cli" build --bundles deb appimage --config src-tauri/tauri.release.conf.json \
    --config '{"bundle":{"createUpdaterArtifacts":false}}' --config "$layer_shell" -- --locked

bundle=$(realpath "${CARGO_TARGET_DIR:-src-tauri/target}/release/bundle")
deb="$bundle/deb/Corneta_${version}_${deb_arch}.deb"
appimage="$bundle/appimage/Corneta_${version}_${image_arch}.AppImage"
if [[ $(dpkg-deb -f "$deb" Architecture) != "$deb_arch" || $(dpkg-deb -f "$deb" Version) != "$version" ]]; then
  echo 'Unexpected Debian package architecture or version.' >&2
  exit 1
fi
# Appimagetool writes a checksum into the runtime's reserved 16-byte ELF section.
if ! read -r digest_offset digest_size < <(
  readelf -SW "$runtime" | awk '{ for (i = 1; i <= NF; i++) if ($i == ".digest_md5") print $(i+3), $(i+4) }'
) || [[ ! $digest_offset =~ ^[[:xdigit:]]+$ || $digest_size != 000010 ]]; then
  echo 'Cannot locate the AppImage runtime checksum field.' >&2
  exit 1
fi
digest_offset=$((16#$digest_offset))
digest_end=$((digest_offset + 16))
runtime_size=$(wc -c < "$runtime")
if (( digest_offset == 0 || digest_end >= runtime_size )) ||
    ! cmp --silent --bytes="$digest_offset" "$runtime" "$appimage" ||
    ! cmp --silent --ignore-initial="$digest_end" --bytes="$((runtime_size - digest_end))" "$runtime" "$appimage"; then
  echo 'The AppImage does not contain the pinned runtime.' >&2
  exit 1
fi
dpkg-deb -x "$deb" "$work/deb"
( cd "$work"; "$appimage" --appimage-extract > appimage-extract.log )

for layout in "$work/deb" "$work/squashfs-root"; do
  for binary in corneta corneta-ffmpeg corneta-ffmpeg-core corneta-mediamtx corneta-mediamtx-core; do
    machine=$(readelf -h "$layout/usr/bin/$binary" | sed -n 's/^ *Machine: *//p')
    if [[ ! -x "$layout/usr/bin/$binary" || "$machine" != "$elf_machine" ]]; then
      echo "Invalid Linux executable: $binary ($machine)." >&2
      exit 1
    fi
  done
  node scripts/check-bundle.mjs --linux-layout "$layout"
done

mkdir "$work/approved"
stem="$work/approved/Corneta_${version}_${arch}"
cp -- "$deb" "$stem.deb"
cp -- "$appimage" "$stem.AppImage"
python3 scripts/linux-appimage-notices.py "$work/squashfs-root" "$stem.AppImage" \
  "$XDG_CACHE_HOME/tauri/AppRun-$arch" "$runtime" "${stem}_linux-notices.zip"
for installer in "$stem.deb" "$stem.AppImage"; do
  node "$cli" signer sign --app-version "$version" "$installer"
  cargo run --locked --manifest-path scripts/distribution-verify/Cargo.toml -- \
    "$installer" "$installer.sig" src-tauri/tauri.conf.json
done
mv -T -- "$work/approved" "$RUNNER_TEMP/linux-distribution"
