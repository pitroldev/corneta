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
for tool in clang cmake meson ninja pkg-config nasm; do command -v "$tool" >/dev/null || { echo "Missing build tool: $tool" >&2; exit 1; }; done
mkdir -p "$cache" "$bin" "$tools" "$work/prefix" "$work/notices/sources"

fetch() {
  local url=$1 sum=$2 target="$cache/$2"
  if ! [[ -f "$target" ]] || [[ $(shasum -a 256 "$target" | cut -d' ' -f1) != "$sum" ]]; then
    curl --fail --location --proto '=https' --proto-redir '=https' --retry 3 "$url" -o "$work/download"
    [[ $(shasum -a 256 "$work/download" | cut -d' ' -f1) == "$sum" ]] || { echo "SHA-256 mismatch: $url" >&2; exit 1; }
    cp "$work/download" "$target.$$.tmp"
    mv "$target.$$.tmp" "$target"
  fi
}
source_archive() {
  local name=$1 url=$2 sum=$3
  fetch "$url" "$sum"
  mkdir "$work/$name"
  tar -xf "$cache/$sum" -C "$work/$name" --strip-components 1
  local extension=tar.gz
  [[ "$url" != *.tar.bz2 ]] || extension=tar.bz2
  cp "$cache/$sum" "$work/notices/sources/$name.$extension"
  printf '%s  %s  %s\n' "$sum" "$name" "$url" >> "$work/notices/sources/inventory.txt"
}

source_archive ffmpeg https://codeload.github.com/FFmpeg/FFmpeg/tar.gz/1a748fe2cd43e3ead22fafb1b5b7d77f153898a8 519e42c103de98a34fc07c2a52c0d6d7b25031f2bd4e42d544bc409fe9fb6477
source_archive x264 https://codeload.github.com/mirror/x264/tar.gz/c24e06c2e184345ceb33eb20a15d1024d9fd3497 090d730e867fc63631782a1287974635d1237d0fa7c6fd1d09fd543620a56689
source_archive x265 https://bitbucket.org/multicoreware/x265_git/get/b81f650e21e8aacbe6a9ad04ce14aefc05b932c0.tar.gz 540de59b5004274f70a4fe229e86c7602d49b5b1a96112fd95a9dcdb5c9f1dc9
source_archive svt-av1 https://gitlab.com/AOMediaCodec/SVT-AV1/-/archive/v3.1.2/SVT-AV1-v3.1.2.tar.bz2 802e9bb2b14f66e8c638f54857ccb84d3536144b0ae18b9f568bbf2314d2de88
source_archive dav1d https://code.videolan.org/videolan/dav1d/-/archive/1.5.5/dav1d-1.5.5.tar.bz2 afc5378daba30eafd11d7b4f0ec863270d7b175f38393a2e1e0ff76f3a45c8b9

export MACOSX_DEPLOYMENT_TARGET=14.0
export CC=clang CXX=clang++
export CFLAGS="-arch $arch -mmacosx-version-min=$MACOSX_DEPLOYMENT_TARGET"
export CXXFLAGS="$CFLAGS"
export LDFLAGS="$CFLAGS"
prefix="$work/prefix"
export PKG_CONFIG_PATH= PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig"
jobs=$(sysctl -n hw.logicalcpu)

(cd "$work/x264" && ./configure --prefix="$prefix" --enable-static --enable-pic --disable-cli --disable-opencl && make -j"$jobs" && make install)
cmake_flags=(-G Ninja "-DCMAKE_INSTALL_PREFIX=$prefix" "-DCMAKE_OSX_ARCHITECTURES=$arch" "-DCMAKE_OSX_DEPLOYMENT_TARGET=$MACOSX_DEPLOYMENT_TARGET" -DCMAKE_INSTALL_LIBDIR=lib -DCMAKE_BUILD_TYPE=Release -DCMAKE_POLICY_VERSION_MINIMUM=3.5)
cmake -S "$work/x265/source" -B "$work/x265-build" "${cmake_flags[@]}" -DENABLE_SHARED=OFF -DENABLE_CLI=OFF
cmake --build "$work/x265-build" --parallel "$jobs"
cmake --install "$work/x265-build"
cmake -S "$work/svt-av1" -B "$work/svt-build" "${cmake_flags[@]}" -DBUILD_SHARED_LIBS=OFF -DBUILD_APPS=OFF
cmake --build "$work/svt-build" --parallel "$jobs"
cmake --install "$work/svt-build"
meson setup "$work/dav1d-build" "$work/dav1d" --prefix="$prefix" --libdir=lib --default-library=static --buildtype=release -Denable_tools=false -Denable_tests=false
meson install -C "$work/dav1d-build"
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
cp "$0" "$root/src-tauri/macos/sidecar.c" "$work/notices/sources/"
mkdir -p "$notices"
cp -R "$work/notices/." "$notices/"
node - "$tools/ffmpeg" "$notices/sidecars.json" <<'NODE'
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const [tool, output] = process.argv.slice(2);
const binarySha256 = createHash("sha256").update(fs.readFileSync(tool)).digest("hex");
fs.writeFileSync(output, JSON.stringify({ ffmpeg: { verified: true, sourceCommit: "1a748fe2cd43e3ead22fafb1b5b7d77f153898a8", binarySha256 } }) + "\n");
NODE
