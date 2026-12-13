# Compatibility and upgrades

Desktop targets and upgrade contracts for this checkout. Each published version lists its available installers on GitHub Releases.

| Surface         | Current contract                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Desktop         | Windows x64, Tauri/WebView2 and the toolchain pinned in the repository; hardware/drivers still need validation with real media.      |
| macOS           | macOS 14+ on Apple Silicon and Intel, WKWebView, Keychain, native media tools and architecture-specific DMGs. See [macOS](MACOS.md). |
| Linux           | .deb and AppImage built on Ubuntu 24.04 for x86-64 and ARM64. WebKitGTK 4.1 and Secret Service. See [Linux](LINUX.md).               |
| Other platforms | Windows ARM has no validated distribution.                                                                                           |
| Demo            | Chromium browser, simulated state; does not test the vault, OBS, OAuth or native GPU.                                                |
| OBS             | obs-websocket v5 integration; the video signal goes into the local ingest server. Permissions and network still matter.              |
| API/website     | Web workspace with its own version; payload/manifest checks and origin policies must stay compatible with the desktop app.           |
| Reports         | NDJSON plus separate chat/video files; parsers have tested legacy support. Do not edit versions by hand to force acceptance.         |
| Settings/vault  | Migrations live in the native layer; secrets do not belong in the exportable JSON. Settings from a future version may be rejected.   |
| Contributor     | Its own identifier: it must not automatically use the vault, updater or data of the official installation. It is not a sandbox.      |

Before changing a format, add old fixtures, test reading, migration and missing fields, and document what changes. Never fix an incompatibility by silently deleting data. The language catalogs are in `src/lib/i18n/` and `web/lib/i18n/`.

Before a real upgrade, end the stream and preserve settings, reports and videos using a procedure suited to your installation. A file backup does not guarantee that the system credential vault is portable. Test the update on a disposable account/VM and check that data is preserved and sidecars shut down. Do not run development builds against the production profile.

Downgrades are not guaranteed: an old version may not understand new data. The updater signature authenticates the artifact; checksums and Authenticode play different roles. See [signing](SIGNING.md) and [auto-update](AUTO-UPDATE.md).
