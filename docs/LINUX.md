# Corneta on Linux

Get Corneta for Linux from the [download page](https://www.corneta.live/en/download/linux). Choose a `.deb` or AppImage for x86-64 or ARM64.

## Direct distribution

Choose the `.deb` for Ubuntu, Debian or another distribution whose package manager can install it. Choose the AppImage to run Corneta directly. Use `uname -m` to match the `_x86_64` or `_aarch64` suffix in the filename. [GitHub Releases](https://github.com/pitroldev/corneta/releases) lists the files and checksums for each version. Both formats use the same signing key and have separate targets for automatic updates.

Packages are built on Ubuntu 24.04. Both formats were verified on Ubuntu 24.04 and Debian 13 on x86-64. The AppImage was also verified on Fedora 44 on x86-64. The download page shows how to run the AppImage when FUSE is unavailable.

The release workflow includes both Linux architectures when the **repository variable** `LINUX_RELEASE_ENABLED` is `1`. The packaging jobs use the existing `production-telemetry` environment and updater signing key. Check the draft and record the Linux results in the [release gates](RELEASE-GATES.md#manual-and-external) before approving `production-release`.

## Contributor build

The Contributor build targets Ubuntu 24.04 on x86-64 and ARM64 and uses a separate profile, with telemetry and automatic updates disabled. Use a disposable checkout without dotenv files, accounts, recordings or application configuration. Install Rust 1.97.1, Node.js 24.18.1 and pnpm 11.18.0.

```sh
sudo apt-get update
sudo apt-get install -y build-essential clang cmake curl file meson nasm ninja-build pkg-config \
  libayatana-appindicator3-dev libbz2-dev libdbus-1-dev libdrm-dev librsvg2-dev \
  libssl-dev libva-dev libwebkit2gtk-4.1-dev libxdo-dev zlib1g-dev
pnpm install --frozen-lockfile
bash scripts/build-linux-media.sh
pnpm contrib:app:build
```

Run `pnpm contrib:app:dev` in your desktop session to develop against the native WebKitGTK window. The app reads OBS Studio's WebSocket settings from the active native or Flatpak profile. It leaves the profile files untouched. Activate a Secret Service provider such as GNOME Keyring or KWallet's Secret Service integration to store stream keys. Credentials stay in the system vault.

## Native validation

Install the additional desktop and media test dependencies:

```sh
sudo apt-get install -y dbus-x11 fakeroot gnome-keyring gstreamer1.0-libav \
  gstreamer1.0-plugins-good libfuse2t64 librsvg2-bin obs-studio patchelf weston xauth xdotool xvfb
CORNETA_CONTRIBUTOR=1 bash scripts/check-linux.sh
```

The check opens the Contributor Debian package and AppImage on X11 and native Wayland without installing them over a real app. It tests MediaMTX and FFmpeg shutdown after a forced exit, exercises vault persistence in a private session and sends synthetic video and audio from OBS exclusively to loopback. The media tests also cover recording and replay. Native validation runs on both architectures in CI.

The build has software encoding with x264, x265 and SVT-AV1. NVIDIA encoding and decoding use NVENC and NVDEC through the system driver. Intel and AMD GPUs can encode with VA-API when the driver supports H.264 encoding and the app can open its DRM render node. Corneta tests the available encoders before offering them. See the [compatibility contract](COMPATIBILITY.md) and [release gates](RELEASE-GATES.md).

## Global shortcuts

On X11, set key combinations in Corneta's settings. On Wayland, choose **Enable desktop shortcuts** in Corneta so the desktop can assign shortcuts through the Global Shortcuts portal. Use the desktop's keyboard settings to change the assigned keys. Corneta offers **Change desktop shortcuts** when the portal exposes its configuration dialog.

If the portal requires a registered app ID and cannot find Corneta's desktop entry, Corneta adds a hidden entry to your user applications directory. This also gives a standalone AppImage an identity in the portal.

You can also assign these commands in your desktop's custom keyboard shortcuts. Keep Corneta running, including in the tray, for the commands to reach it.

```sh
corneta --shortcut-action toggle-live
corneta --shortcut-action mark-moment
corneta --shortcut-action brb
```

For an AppImage, use the absolute path to the executable AppImage in place of `corneta`. The actions follow the same live-state controls as other Corneta shortcuts.
