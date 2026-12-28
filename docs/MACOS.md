# Corneta on macOS

The [macOS compatibility checklist](macos-compatibility.html) covers the validated systems and remaining hardware, workflow and distribution checks.

## Installation and updates

The native build targets macOS 14 (Sonoma) or later on Apple Silicon and Intel. In **About This Mac**, look for **Chip** (Apple Silicon) or **Processor** (Intel). Download the matching DMG, open it, drag Corneta to Applications and launch it from there. The file name ends in `_aarch64.dmg` for Apple Silicon or `_x86_64.dmg` for Intel. The [official releases](https://github.com/pitroldev/corneta/releases) list the packages available for each version.

Corneta uses WKWebView and stores credentials in the user's default Keychain. If it is locked, Settings keeps the last confirmed credential status. Unlock the Keychain before removing a credential. Corneta reads OBS WebSocket settings from Application Support and follows the configuration and profile locations selected in OBS Studio. Grant local network access when using the phone Deck. Builds with the experimental Mesa feature enabled can also request camera and microphone access. Manage those choices in System Settings → Privacy & Security. Recording folders must be mounted and writable. Global GPU utilization is available when the driver publishes a device counter. Per-process GPU metrics can be unavailable. The encoder probe runs an actual encode before selecting VideoToolbox.

Reading questions aloud uses a macOS voice in the language of the app. If there is none, add one in System Settings → Accessibility. The voice plays on the default output of the system. On macOS 15.4 or later you can choose another one; to list them, macOS asks for microphone access, and Corneta closes the microphone right away. During a live, Corneta keeps the Mac awake; the display can still turn off, and closing the lid of a laptop still puts it to sleep. While a live is on, quitting from the menu or the Dock and logging out ask for confirmation first.

While its pin is on, the floating chat stays over other windows, over games and apps in full screen and on every desktop. **Game mode** also takes its background away and sends clicks to the game. In OBS, capture only the game: a capture of the whole screen can show the chat. macOS asks once whether Corneta may send notifications. They appear even while Corneta is in front, and you can change the answer in System Settings → Notifications.

OBS on macOS only opens the pages of its first Browser source when it starts with that source in a scene. If Corneta adds the first one, the overlay, or the experimental Mesa feature, stays empty until you close and reopen OBS, and Corneta asks for that next to the button that added it. The next ones appear right away.

The desktop updater selects a signed application archive for the installed architecture. Finish streaming and recording before installing. The application contains its own media tools and ships the corresponding FFmpeg sources and build recipe in `Corneta.app/Contents/Resources/third-party/`.

## Contributor build

Use a disposable checkout without dotenv files, accounts, recordings or application configuration. Install Xcode Command Line Tools, the Rust version pinned in the repository, Python 3.10 or later, Node 24.18.1 and pnpm 11.18.0. Use a native shell for the intended chip. The media build verifies the Meson archive and runs it from a temporary directory with `python3`.

```sh
HOMEBREW_NO_INSTALL_UPGRADE=1 brew install cmake ninja nasm pkgconf
pnpm install --frozen-lockfile
bash scripts/build-macos-media.sh
pnpm contrib:app:build
```

The build uses the Contributor identifier, a separate Keychain service and an isolated Cargo output directory. To exercise the synthetic checks configured in the native CI matrix, run `CORNETA_CONTRIBUTOR=1 bash scripts/check-macos.sh` in that checkout. The check copies the app from a read-only DMG into a temporary Applications folder. A loopback server supplies the new archive signed with a temporary key. The updater rejects damaged bytes and replaces the installed bundle. Hosted runners open the app before and after the update. They also start the updated app with its login argument, reopen its window through Launch Services, and check that a second manual launch restores the same process. Gatekeeper approval for public downloads, camera permissions, OBS discovery and hardware encoding depend on the signing identity or host.

The separate hosted [credential check](../scripts/check-macos-keychain.sh) reads and replaces a synthetic Keychain entry from a second process. It repeats the check with a temporary default Keychain, locks it, verifies the last confirmed credential status, then unlocks it and restores the runner's original default.

On hosted runners the replay check opens both an indexed recording and a remuxed recording in WKWebView. It serves the files through Corneta's replay server, applies the application's content security policy and checks seeking, playback, the pictures copied from a paused video and byte-range reads. The recording check mounts APFS and exFAT disk images, writes and decodes a synthetic preview next to existing files, then tests each folder after ejection and after a read-only remount.

Hosted CI also runs `python3 scripts/check-macos-obs.py` after the native checks. It installs a pinned OBS Studio build using a verified disk image and creates a disposable OBS configuration with relocated profiles. Corneta detects and opens OBS, configures its authenticated WebSocket connection and receives synthetic moving video and audio through the packaged MediaMTX on loopback. The check requires a fresh hosted runner with no OBS configuration. On Intel macOS 26, the hosted runner checks whether AppKit can render an icon before the installed-app UI test and again before opening OBS. If that call hangs, it restarts the disposable user's IconServices agent with Metal error logging and verifies that it can draw the icon before opening OBS normally. The hosted virtual GPU has a [documented IconServices failure](https://github.com/actions/runner-images/issues/14751).

When running the CI workflow manually, select `extended_macos` to add macOS 26 on both chips and macOS 27 on Apple Silicon to the standard macOS 15 jobs. GitHub calls the macOS 27 runner `xcode-27`. The deployment target is macOS 14. Sonoma requires a separate host to verify installation and runtime behavior.

Before registering OBS, the runner extracts the official Streamlabs Desktop update for its chip, verifies the bundle signature and registers the closed app. Corneta must find Streamlabs and report OBS absent even with an unrelated process named `obs`. Streamlabs users configure their RTMP destination manually.

The OBS fixture drives the Contributor desktop commands from an isolated development webview. It holds the configured ingest port, checks the error shown to the UI, selects a free port and reconfigures OBS. Two loopback RTMP receivers decode the actual destination streams. The check drops one receiver, verifies that the other still receives moving video and tone on its original connection, then reconnects it. It checks automatic and manual standby, audio and video after the source returns, and disconnection of both receivers when the session stops. A quit request sent during the live, as the Dock sends it, must show the confirmation and leave both outputs running.

The same webview loads the built Live screen for a rehearsal. It checks the local-only verdict in the bar beside GO LIVE, the decoded OBS frame and thumbnail, and cancellation with Streamlabs selected. Rehearsals can start OBS only when its custom RTMP server and key match the local ingest. A stream already in progress stays under its owner's control.

The file panel check opens diagnostics, settings export and import, and a CSV report from that webview. An AppKit observer linked only into the test executable cancels each visible panel. The check requires each command to return cancellation and preserve the configuration. It also opens the diagnostic panel with the Export diagnostics button in Settings. The check then closes the window to the menu bar, where the page must read a question aloud and keep answering.

The installed app has a separate [XCTest UI check](../scripts/macos-ui/SettingsUITests.swift). It finds the title bar during the first setup, opens the protections menu and a list of the Overlays screen with Reduce Motion on, sets a hotkey with the mouse, exports a settings backup, imports a synthetic target from a Unicode filename and saves a diagnostic report from Settings. The import confirmation stays open until the user chooses a file or dismisses the dialog. The test reads the saved files to check the target count, revision, architecture and exclusion of credentials and identifying fields.

In Recording settings, the same test opens an unavailable folder and checks the error. It then chooses a folder with a path longer than 400 characters, cancels a second choice and relaunches the installed app. It checks the folder shown in Settings, the full path in a fresh backup and the folder window opened in Finder.

## Direct distribution

Set the **repository variable** `MACOS_RELEASE_ENABLED=1` to include both Mac architectures in a tagged release. Configure the Apple signing settings in the protected `production-telemetry` environment. The updater shares the repository signing key used by the Windows release.

| Setting                                                                   | Value                                                                                                      |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Variable `APPLE_SIGNING_IDENTITY`                                         | Full Developer ID Application identity, including the team ID                                              |
| Secrets `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`                 | Base64-encoded PKCS#12 certificate with its private key, and the password                                  |
| Secrets `APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_API_KEY_P8`           | App Store Connect team key ID, issuer ID and multiline PEM contents of the notary key                      |
| Secrets `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | The release workflow passes the existing repository updater key and its optional password to both Mac jobs |

Both native jobs reuse the scanned frontend for the tagged commit. Each verifies its signed app, stapled ticket, updater signature and mounted disk image before handing off its DMG, archive and signature. The publishing job checks both inventories, regenerates the shared manifest and checksums, and attests the approved files. With the flag off, the Windows release retains its five-file format. With it on, a missing Mac package blocks the entire release. After the first stable Mac release, promotion also requires both Mac updater targets for each newer Latest release. See the [Tauri signing guide](https://v2.tauri.app/distribute/sign/macos/) and the [Apple notarization guide](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).

The release log records a separate Apple submission ID for the app and the DMG. After an upload, network retries query the same ID. Each submission can wait up to 90 minutes for acceptance. Use `xcrun notarytool log <submission-id>` with the team's notary credentials to investigate a rejection. The updater archive is created and signed after the app receives its ticket.
