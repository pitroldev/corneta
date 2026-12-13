#!/bin/bash

media_sha256() {
  if command -v sha256sum >/dev/null; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

fetch() {
  local url=$1 sum=$2 target="$cache/$2"
  if ! [[ -f "$target" ]] || [[ $(media_sha256 "$target") != "$sum" ]]; then
    curl --fail --location --proto '=https' --proto-redir '=https' --retry 3 "$url" -o "$work/download"
    [[ $(media_sha256 "$work/download") == "$sum" ]] || { echo "SHA-256 mismatch: $url" >&2; exit 1; }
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

prepare_media_sources() {
  source_archive ffmpeg https://codeload.github.com/FFmpeg/FFmpeg/tar.gz/1a748fe2cd43e3ead22fafb1b5b7d77f153898a8 519e42c103de98a34fc07c2a52c0d6d7b25031f2bd4e42d544bc409fe9fb6477
  source_archive x264 https://codeload.github.com/mirror/x264/tar.gz/c24e06c2e184345ceb33eb20a15d1024d9fd3497 090d730e867fc63631782a1287974635d1237d0fa7c6fd1d09fd543620a56689
  source_archive x265 https://bitbucket.org/multicoreware/x265_git/get/b81f650e21e8aacbe6a9ad04ce14aefc05b932c0.tar.gz 540de59b5004274f70a4fe229e86c7602d49b5b1a96112fd95a9dcdb5c9f1dc9
  # SVT-AV1 4.3.1 includes the picture manager fixes for stalls while draining a GOP.
  source_archive svt-av1 https://codeload.github.com/AOMediaCodec/SVT-AV1/tar.gz/462771f87694e959cc1d3f9addde23d7015662e3 cd4926f43bceca29c83a2910cc5ec9d796786bed599694fe6c63ef79923c7ef9
  source_archive dav1d https://code.videolan.org/videolan/dav1d/-/archive/1.5.5/dav1d-1.5.5.tar.bz2 afc5378daba30eafd11d7b4f0ec863270d7b175f38393a2e1e0ff76f3a45c8b9
}

build_media_codecs() {
  local jobs=$1
  shift
  (cd "$work/x264" && ./configure --prefix="$prefix" --enable-static --enable-pic --disable-cli --disable-opencl && make -j"$jobs" && make install)
  cmake -S "$work/x265/source" -B "$work/x265-build" "$@" -DENABLE_SHARED=OFF -DENABLE_CLI=OFF
  cmake --build "$work/x265-build" --parallel "$jobs"
  cmake --install "$work/x265-build"
  cmake -S "$work/svt-av1" -B "$work/svt-build" "$@" -DBUILD_SHARED_LIBS=OFF -DBUILD_APPS=OFF
  cmake --build "$work/svt-build" --parallel "$jobs"
  cmake --install "$work/svt-build"
  meson setup "$work/dav1d-build" "$work/dav1d" --prefix="$prefix" --libdir=lib --default-library=static --buildtype=release -Denable_tools=false -Denable_tests=false
  meson install -C "$work/dav1d-build"
}
