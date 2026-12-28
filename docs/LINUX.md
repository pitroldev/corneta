# Corneta on Linux

Get Corneta for Linux from the [download page](https://www.corneta.live/en/download/linux). Choose a `.deb` or AppImage for x86-64 or ARM64.

## Direct distribution

Choose the `.deb` for Ubuntu, Debian or another distribution whose package manager can install it. Choose the AppImage to run Corneta directly. Use `uname -m` to match the `_x86_64` or `_aarch64` suffix in the filename. [GitHub Releases](https://github.com/pitroldev/corneta/releases) lists the files and checksums for each version. Both formats use the same signing key and have separate targets for automatic updates.

Packages are built on Ubuntu 24.04. Both formats were verified on Ubuntu 24.04 and Debian 13 on x86-64. The AppImage was also verified on Fedora 44 and Arch Linux on x86-64. The download page shows how to run the AppImage when FUSE is unavailable.

## Desktop integration

**Password vault.** Corneta keeps stream keys and sign-ins in the Secret Service of the desktop, such as GNOME Keyring or KDE Wallet. It starts KDE Wallet when nothing else answers. The first save asks for a new vault password when no login has created one, which happens with automatic logins and window managers. Without a vault, Corneta says what to install, and saving works as soon as one is running. The `.deb` recommends GNOME Keyring when neither is installed.

**OBS Studio.** Corneta detects and opens OBS from the distribution's packages, Flatpak or the snap, and reads the WebSocket settings of the one that is running. If more than one is installed, open just one. The Ubuntu and Debian packages come without the Browser source, so alerts, on-screen chat and message highlights need OBS from [Flathub](https://flathub.org/apps/com.obsproject.Studio) or, on Ubuntu, from the [official PPA](https://obsproject.com/download).

**NVIDIA.** WebKitGTK and NVIDIA's driver do not share pictures correctly: on X11 the window can stay empty, and on Wayland the desktop can close the app as soon as it opens. When the driver is loaded, Corneta starts with `WEBKIT_DISABLE_DMABUF_RENDERER=1` on X11 and, before WebKitGTK 2.54.2, with `__NV_DISABLE_EXPLICIT_SYNC=1` on Wayland, and writes the choice to its log. Video encoding still uses the card. To keep Corneta from choosing, start it with either variable set to `0`.

**Tray.** GNOME shows no tray icons without the AppIndicator extension, which Ubuntu includes. On a desktop without a tray, closing the window quits Corneta.

**Always on top.** Only the desktop can keep a window on top on Wayland. There, the pin of the floating chat opens the desktop's window menu.

**Chat over the game.** **Game mode** puts the floating chat over the game with no background, and clicks go to the game. It works on X11 and on Wayland desktops with the layer shell protocol, such as KDE Plasma, COSMIC, Sway and Hyprland. GNOME does not have it, so the first use of the button there asks to reopen Corneta through X11, with `GDK_BACKEND=x11,wayland`. From then on it opens that way, until you turn off **Chat over the game** in **Settings → Corneta on your PC**: GNOME can draw X11 programs blurry on a display with a fractional scale. On X11, a window manager without a compositor draws the chat on black. In OBS, capture only the game: a capture of the whole screen shows the chat.

**Reading questions aloud.** Install `espeak-ng`. The voice plays on the default output of the system.

**Emoji.** Chat messages need a color emoji font. The `.deb` recommends `fonts-noto-color-emoji`; on Arch Linux, install `noto-fonts-emoji`.

## Release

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

Run `pnpm contrib:app:dev` in your desktop session to develop against the native WebKitGTK window. The app reads OBS Studio's WebSocket settings from the active native, Flatpak or snap profile. It leaves the profile files untouched. Credentials stay in the system vault.

## Native validation

Install the additional desktop and media test dependencies:

```sh
sudo apt-get install -y dbus-x11 espeak-ng fakeroot gnome-keyring gstreamer1.0-libav \
  gstreamer1.0-plugins-good libfuse2t64 libgtk-layer-shell0 librsvg2-bin obs-studio patchelf weston \
  xauth xdotool xvfb
CORNETA_CONTRIBUTOR=1 bash scripts/check-linux.sh
```

The check opens the Contributor Debian package and AppImage on X11 and native Wayland without installing them over a real app. It tests MediaMTX and FFmpeg shutdown after a forced exit, exercises vault persistence in private sessions, with a vault opened by the login and with one that the first save has to create, and sends synthetic video and audio from OBS exclusively to loopback. The media tests also cover recording and replay. Native validation runs on both architectures in CI.

The build has software encoding with x264, x265 and SVT-AV1. NVIDIA encoding, decoding and scaling use NVENC, NVDEC and CUDA through the system driver. The driver compiles the scaling code the first time it runs, so the first live after an update of the driver or of FFmpeg starts resized destinations a few seconds later. Intel and AMD GPUs can encode with VA-API when the driver supports H.264 encoding and the app can open its DRM render node. The AppImage uses the VA-API libraries of the system when they are installed, so they match its driver. Corneta tests the available encoders before offering them. GPU usage comes from the AMD driver or `nvidia-smi`; Intel publishes it only to administrators. See the [compatibility contract](COMPATIBILITY.md) and [release gates](RELEASE-GATES.md).

## Global shortcuts

On X11, set key combinations in Corneta's settings. On Wayland, choose **Enable desktop shortcuts** in Corneta so the desktop can assign shortcuts through the Global Shortcuts portal. Use the desktop's keyboard settings to change the assigned keys. Corneta offers **Change desktop shortcuts** when the portal exposes its configuration dialog.

If the portal requires a registered app ID and cannot find Corneta's desktop entry, Corneta adds a hidden entry to your user applications directory. This also gives a standalone AppImage an identity in the portal.

You can also assign these commands in your desktop's custom keyboard shortcuts. Keep Corneta running, including in the tray, for the commands to reach it.

```sh
corneta --shortcut-action toggle-live
corneta --shortcut-action mark-moment
corneta --shortcut-action brb
corneta --shortcut-action counter-up
corneta --shortcut-action counter-down
corneta --shortcut-action game-chat
corneta --shortcut-action chat-corner
```

For an AppImage, use the absolute path to the executable AppImage in place of `corneta`. The actions follow the same live-state controls as other Corneta shortcuts.
