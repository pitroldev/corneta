#!/bin/bash
set -euo pipefail

if [[ $(uname -s) != Darwin ]]; then
  echo 'The macOS media tools must be built on macOS.' >&2
  exit 1
fi
root=$(cd "$(dirname "$0")/.." && pwd)
bin="$root/src-tauri/binaries"
tools="$root/.artifacts/media-tools"
notices="$bin/third-party"
cache="${XDG_CACHE_HOME:-$HOME/Library/Caches}/corneta/media-sources"
work=$(mktemp -d "${TMPDIR:-/tmp}/corneta-media.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
arch=$(uname -m)
case "$arch" in
  arm64) triple=aarch64-apple-darwin; mtx_arch=arm64; mtx_sum=b57e9e2f2fe418b37048ab613ae05fb744ac260dbc3f2ba63a64f9f6cf00156e ;;
  x86_64) triple=x86_64-apple-darwin; mtx_arch=amd64; mtx_sum=21989f4b046e4b4619d5c88835445c52bd766c7bc26199886e480d6304863211 ;;
  *) echo "Unsupported macOS architecture: $arch" >&2; exit 1 ;;
esac
for tool in clang cmake python3 ninja pkg-config nasm; do command -v "$tool" >/dev/null || { echo "Missing build tool: $tool" >&2; exit 1; }; done
mkdir -p "$cache" "$bin" "$tools" "$work/bin" "$work/prefix" "$work/notices/sources"

# shellcheck source=scripts/unix-media-sources.sh
source "$root/scripts/unix-media-sources.sh"

# Homebrew's Meson dependency can collide with the Intel runner's Python installation.
meson_version=1.12.1
meson_sum=ab0a6ca09f8ef70c564c8241fb5a23957886a0b53fb58412b5e07eaf07dba743
fetch "https://github.com/mesonbuild/meson/releases/download/$meson_version/meson-$meson_version.tar.gz" "$meson_sum"
tar -xf "$cache/$meson_sum" -C "$work"
ln -s "$work/meson-$meson_version/meson.py" "$work/bin/meson"
export PATH="$work/bin:$PATH"
meson --version

prepare_media_sources

export MACOSX_DEPLOYMENT_TARGET=14.0
export CC=clang CXX=clang++
export CFLAGS="-arch $arch -mmacosx-version-min=$MACOSX_DEPLOYMENT_TARGET"
export CXXFLAGS="$CFLAGS"
export LDFLAGS="$CFLAGS"
prefix="$work/prefix"
export PKG_CONFIG_PATH= PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig"
jobs=$(sysctl -n hw.logicalcpu)

cmake_flags=(-G Ninja "-DCMAKE_INSTALL_PREFIX=$prefix" "-DCMAKE_OSX_ARCHITECTURES=$arch" "-DCMAKE_OSX_DEPLOYMENT_TARGET=$MACOSX_DEPLOYMENT_TARGET" -DCMAKE_INSTALL_LIBDIR=lib -DCMAKE_BUILD_TYPE=Release -DCMAKE_POLICY_VERSION_MINIMUM=3.5)
build_media_codecs "$jobs" "${cmake_flags[@]}"
(cd "$work/ffmpeg" && ./configure --prefix="$prefix" --disable-autodetect --disable-doc --disable-debug --disable-ffplay --disable-shared --enable-static \
    --enable-gpl --enable-version3 --enable-libx264 --enable-libx265 --enable-libsvtav1 --enable-libdav1d --enable-videotoolbox --enable-audiotoolbox \
    --enable-securetransport --enable-zlib --enable-bzlib --enable-iconv --pkg-config-flags=--static --extra-libs='-lc++ -liconv' && make -j"$jobs" && make install)

mtx_url="https://github.com/bluenviron/mediamtx/releases/download/v1.19.3/mediamtx_v1.19.3_darwin_${mtx_arch}.tar.gz"
fetch "$mtx_url" "$mtx_sum"
mkdir "$work/mtx"
tar -xf "$cache/$mtx_sum" -C "$work/mtx"
clang -std=c11 -Wall -Wextra -Werror -arch "$arch" -mmacosx-version-min="$MACOSX_DEPLOYMENT_TARGET" "$root/src-tauri/macos/sidecar.c" -o "$work/launcher"
for tool in ffmpeg ffprobe; do install -m 755 "$prefix/bin/$tool" "$tools/$tool"; done
install -m 755 "$prefix/bin/ffmpeg" "$bin/ffmpeg-core-$triple"
install -m 755 "$work/mtx/mediamtx" "$bin/mediamtx-core-$triple"
for tool in ffmpeg mediamtx; do
  install -m 755 "$work/launcher" "$bin/$tool-$triple"
  lipo "$bin/$tool-core-$triple" -verify_arch "$arch"
  if otool -L "$bin/$tool-core-$triple" | tail -n +2 | awk '{print $1}' | grep -Ev '^(/usr/lib/|/System/Library/)' | grep .; then
    echo "Bundled $tool has a non-system dynamic dependency." >&2; exit 1
  fi
done
"$bin/ffmpeg-$triple" -version > "$work/notices/FFmpeg-version.txt"
"$bin/ffmpeg-$triple" -buildconf > "$work/notices/FFmpeg-buildconf.txt" 2>&1
"$bin/mediamtx-$triple" --version
cp "$work/mtx/LICENSE" "$work/notices/MediaMTX-LICENSE.txt"
printf '%s  %s\n' "$mtx_sum" "$mtx_url" > "$work/notices/MediaMTX-origin.txt"
cp "$work/ffmpeg/COPYING.GPLv3" "$work/notices/FFmpeg-LICENSE.txt"
cp "$root/THIRD_PARTY_NOTICES.md" "$work/notices/"
cp "$0" "$root/scripts/unix-media-sources.sh" "$root/src-tauri/macos/sidecar.c" "$work/notices/sources/"
mkdir -p "$notices"
cp -R "$work/notices/." "$notices/"
node - "$tools/ffmpeg" "$notices/sidecars.json" <<'NODE'
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const [tool, output] = process.argv.slice(2);
const binarySha256 = createHash("sha256").update(fs.readFileSync(tool)).digest("hex");
fs.writeFileSync(output, JSON.stringify({ ffmpeg: { verified: true, sourceCommit: "1a748fe2cd43e3ead22fafb1b5b7d77f153898a8", binarySha256 } }) + "\n");
NODE
