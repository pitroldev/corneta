#!/bin/bash
set -euo pipefail

if [[ $(uname -s) != Linux ]]; then
  echo 'The Linux media tools must be built on Linux.' >&2
  exit 1
fi
root=$(cd "$(dirname "$0")/.." && pwd)
bin="$root/src-tauri/binaries"
tools="$root/.artifacts/media-tools"
notices="$bin/third-party"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/corneta/media-sources"
work=$(mktemp -d "${TMPDIR:-/tmp}/corneta-linux-media.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
case "$(uname -m)" in
  x86_64) triple=x86_64-unknown-linux-gnu; mtx_arch=amd64; mtx_sum=a7ba21268fccda3ebc43fdad76b87fddb85ce77e725b5cb637bca724b5394fbe ;;
  aarch64) triple=aarch64-unknown-linux-gnu; mtx_arch=arm64; mtx_sum=9e5b38a5b5fcab1916341b024031b2fc5dc6a2059baed9ba3f3b0d3768d231a8 ;;
  *) echo 'Unsupported Linux architecture.' >&2; exit 1 ;;
esac
for tool in clang cmake meson ninja pkg-config nasm; do
  command -v "$tool" >/dev/null || { echo "Missing build tool: $tool" >&2; exit 1; }
done
mkdir -p "$cache" "$bin" "$tools" "$work/prefix" "$work/notices/sources"

# shellcheck source=scripts/unix-media-sources.sh
source "$root/scripts/unix-media-sources.sh"
prepare_media_sources
source_archive nv-codec-headers https://codeload.github.com/FFmpeg/nv-codec-headers/tar.gz/1889e62e2d35ff7aa9baca2bceb14f053785e6f1 e30d4791fd386de8b5c9f88dec781e546ec148b8808440dd421da5f26c2700ae

prefix="$work/prefix"
export CC=clang CXX=clang++
export PKG_CONFIG_PATH="$prefix/lib/pkgconfig"
unset PKG_CONFIG_LIBDIR
jobs=$(nproc)
if (( jobs > 6 )); then jobs=6; fi
# Static codec libraries must contain native objects even on runners with an LTO linker.
cmake_flags=(-G Ninja "-DCMAKE_INSTALL_PREFIX=$prefix" -DCMAKE_INSTALL_LIBDIR=lib -DCMAKE_BUILD_TYPE=Release -DCMAKE_POLICY_VERSION_MINIMUM=3.5 -DCMAKE_INTERPROCEDURAL_OPTIMIZATION=OFF)
build_media_codecs "$jobs" "${cmake_flags[@]}"
make -C "$work/nv-codec-headers" PREFIX="$prefix" install
(
  cd "$work/ffmpeg"
  if ! ./configure --prefix="$prefix" --cc="$CC" --cxx="$CXX" \
    --disable-autodetect --disable-doc --disable-debug --disable-ffplay --disable-shared --enable-static \
    --enable-gpl --enable-version3 --enable-libx264 --enable-libx265 --enable-libsvtav1 --enable-libdav1d \
    --enable-ffnvcodec --enable-nvenc --enable-nvdec --enable-cuvid --enable-cuda-llvm \
    --enable-libdrm --enable-vaapi \
    --enable-openssl --enable-zlib --enable-bzlib --pkg-config-flags=--static --extra-libs=-lstdc++; then
    tail -60 ffbuild/config.log >&2
    exit 1
  fi
  make -j"$jobs"
  make install
)

mtx_url="https://github.com/bluenviron/mediamtx/releases/download/v1.19.3/mediamtx_v1.19.3_linux_${mtx_arch}.tar.gz"
fetch "$mtx_url" "$mtx_sum"
mkdir "$work/mtx"
tar -xf "$cache/$mtx_sum" -C "$work/mtx" mediamtx LICENSE
clang -std=c11 -Wall -Wextra -Werror -O2 "$root/src-tauri/linux/sidecar.c" -o "$work/launcher"
protocols=$("$prefix/bin/ffmpeg" -hide_banner -protocols)
grep -qw rtmps <<< "$protocols" || { echo 'The FFmpeg build cannot connect to RTMPS.' >&2; exit 1; }
encoders=$("$prefix/bin/ffmpeg" -hide_banner -encoders)
for codec in h264_nvenc hevc_nvenc av1_nvenc h264_vaapi hevc_vaapi av1_vaapi; do
  grep -qw "$codec" <<< "$encoders" || { echo "Missing FFmpeg encoder: $codec" >&2; exit 1; }
done
filters=$("$prefix/bin/ffmpeg" -hide_banner -filters)
grep -qw scale_cuda <<< "$filters" || { echo 'The FFmpeg build cannot scale video on NVIDIA GPUs.' >&2; exit 1; }
for tool in ffmpeg ffprobe; do install -m 755 "$prefix/bin/$tool" "$tools/$tool"; done
install -m 755 "$prefix/bin/ffmpeg" "$bin/corneta-ffmpeg-core-$triple"
install -m 755 "$work/mtx/mediamtx" "$bin/corneta-mediamtx-core-$triple"
for tool in ffmpeg mediamtx; do install -m 755 "$work/launcher" "$bin/corneta-$tool-$triple"; done

"$bin/corneta-ffmpeg-$triple" -version > "$work/notices/FFmpeg-version.txt"
"$bin/corneta-ffmpeg-$triple" -buildconf > "$work/notices/FFmpeg-buildconf.txt" 2>&1
"$bin/corneta-mediamtx-$triple" --version
cp "$work/mtx/LICENSE" "$work/notices/MediaMTX-LICENSE.txt"
printf '%s  %s\n' "$mtx_sum" "$mtx_url" > "$work/notices/MediaMTX-origin.txt"
cp "$work/ffmpeg/COPYING.GPLv3" "$work/notices/FFmpeg-LICENSE.txt"
cp "$root/THIRD_PARTY_NOTICES.md" "$work/notices/"
cp "$0" "$root/scripts/unix-media-sources.sh" "$root/src-tauri/linux/sidecar.c" "$work/notices/sources/"
mkdir -p "$notices"
cp -R "$work/notices/." "$notices/"
node - "$tools/ffmpeg" "$notices/sidecars.json" <<'NODE'
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const [tool, output] = process.argv.slice(2);
const binarySha256 = createHash("sha256").update(fs.readFileSync(tool)).digest("hex");
fs.writeFileSync(output, JSON.stringify({ ffmpeg: { verified: true, sourceCommit: "1a748fe2cd43e3ead22fafb1b5b7d77f153898a8", binarySha256 } }) + "\n");
NODE
