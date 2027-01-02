# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Brazilian streamers who use OBS or another RTMP-compatible streaming app and want to stream to more than one platform without running servers or depending on a relay subscription. The audience includes beginners who need a guided flow and experienced streamers who value per-destination control, resilience and privacy.

## Product Purpose

The public site presents and distributes Corneta, a desktop app that receives a single local RTMP signal and sends it to multiple destinations. OBS is the recommended app because it has setup, control and stats integration. The public surface succeeds when a visitor understands the benefit within a few seconds and finds the installer for their system.

Corneta runs on Windows, macOS and Linux. The app must not be presented as experimental or as getting ready for a beta. Experimental labels apply only to the specific features and integrations listed in this document, not to the product as a whole. Installer availability follows the published releases.

## Positioning

Corneta runs multistreaming locally and keeps each destination independent. That lets the streamer monitor, reconnect, pause and adjust outputs separately, with no monthly relay fee and with keys, settings and reports kept on the streamer's computer.

## Operating Context

The streamer prepares scenes, camera and audio in OBS or another RTMP-compatible app. Corneta comes after it: it receives the local signal, measures the available upload, distributes the stream, monitors the destinations and gathers useful information during and after the stream. Automatic setup, start/stop control and the built-in stats are specific to OBS; other sources require pointing them manually at the local server and key.

## Capabilities and Constraints

- Use Windows 10/11 x64, macOS 14 or later on Apple Silicon or Intel, or the Linux packages built on Ubuntu 24.04 for x86-64 and ARM64. Linux users can choose .deb or AppImage.
- Requires an RTMP-compatible video/audio source. OBS is recommended but not required; accepting the signal from another app does not mean offering the same setup, control and stats integration.
- Multistreaming, OBS setup, upload test, independent destinations, chat, alerts, aggregated audience and reports exist in the product.
- Stream keys are kept in the operating system's native vault.
- Three quality modes exist, with these names in the interface: “Straight up” (copies the OBS signal to every destination), “Smart” (copies what already fits and re-encodes only what needs it) and “All out” (re-encodes each destination with the platform's preset). The app estimates combined upload, number of re-encodes and load before the stream.
- Re-encoding uses a verified hardware encoder when available and falls back to software. The operating system, GPU and driver determine which encoders are available. Corneta estimates how many simultaneous sessions your graphics card can handle.
- A vertical 9:16 crop with pan and zoom exists (framing editor + engine filter) for destinations that only accept portrait video. With OBS connected, each scene can have its own crop.
- A destination left out when the stream started can join mid-stream without dropping the others.
- Unified chat reads Twitch, Kick and YouTube with emotes (BTTV/FFZ/7TV and native), badges and timestamps; it sends messages and can delete messages and time users out. A floating window shows chat, alerts or both.
- The floating chat can sit over the game with no background, and clicks go to the game (Ctrl+Alt+H by default). On Windows the game needs a borderless window and viewers do not see the chat. On macOS and Linux only a capture of the game itself keeps the chat off the stream, so the page has to say so.
- Native alerts (follower, sub, resub, subgift, bits, raid, member, superchat) and external sources (Streamlabs, StreamElements) exist; tokens are kept in the vault.
- An OBS overlay exists: a local loopback server serves alerts, chat, highlights and counters as a Browser Source, with configurable position, size, duration, sound and limits, plus a test alert. It has 61 ready-made styles, options to change them, the streamer's own HTML and CSS, and Streamlabs Chat Box and Alert Box themes.
- Counters exist (deaths, wins or anything else): the number shows on stream and changes in the app, on the phone Deck or with a hotkey.
- Auto-bitrate exists and acts on destinations that are re-encoding. The Audio normalizer (loudnorm) exists and is opt-in.
- Automatic YouTube exists: with the account connected, the app creates the broadcast and injects the key when the stream starts. After a drop, the stream can go back to the same YouTube live.
- Each platform can have its own title. Twitch and Kick also take tags, and YouTube takes its own cover. Corneta can suggest the game's category on Twitch and Kick; nothing changes until the streamer accepts.
- A month and year recap exists in Reports: every platform added up, with a picture to post.
- The Instagram sign-in waits for Meta's approval and must not be promoted before that.
- The interface exists in Portuguese, English and Spanish.
- Global shortcuts, tray, open at login, light/dark theme, destination profiles and settings backup exist.
- Per-destination metrics during the stream exist: bitrate, fps, dropped frames, time on air, plus CPU, GPU and OBS stats.
- Co-streaming with guests (“Table”) exists in the code, but it is turned off by a feature flag and must not be promoted.
- The Twitch implementation is not a certification of real-world operation. This source does not present a verifiable per-platform stream rehearsal; the external matrix must be recorded and approved before distribution.
- TikTok, Instagram and X are experimental.
- Protection through the “BE RIGHT BACK” screen when OBS drops exists.
- Deck mode exists: the phone, through the browser and without installing an app, becomes the stream's control panel on the local network. It marks moments, turns on BE RIGHT BACK, switches scene and microphone, changes the title, sends a message to chat, pauses a destination and runs combos. It also shows warnings with the action that fixes them, the chat and the stream's health. It is off by default and pairs by QR code, with a 4-digit code and permission on the PC. It only works with the PC and the phone on the same network. The session is encrypted after pairing, but the page itself loads over plain HTTP ([network surface](../docs/NETWORK-SURFACE.md)), so the site has to tell people to avoid public Wi-Fi.
- The phone camera exists: the phone, through the browser and without installing an app, becomes a wireless camera in OBS, to show hands, a pet or a kitchen. It sends the picture in up to 1080p at 30 frames per second, without sound. It is off by default and connects by QR code, with the phone and the PC on the same network. The phone needs the internet only to open the page on this site, and the picture goes straight to OBS without leaving the house ([network surface](../docs/NETWORK-SURFACE.md)). It was tested with browsers on a computer, so do not promise a phone model, a delay or a battery life before it is tested on real phones.
- Black or frozen screen detection must not be presented as finished.
- Each destination uses upload; transcoding can also use CPU or GPU.
- The local core is free and the project uses the MIT license.

## Brand Commitments

- The product name is Corneta.
- The existing brand and the bugle symbol are recognizable product assets.
- The voice must be casual, direct, Brazilian and appealing to streamers.
- Avoid overly technical, formal or editorial language.
- Communication must be fun without seeming childish and confident without hiding limitations.

## Evidence on Hand

- Working app interface in `../src/`.
- Landing page film (`public/video/film-*`, with a poster per language in `public/images/lp/`): a drawn story of three minutes, with a version for each language. The voices and sound effects are AI-generated, and the music plays CC0 recordings of real instruments. The app screens in it are captures of the contributor demo mode; the characters, names and numbers are invented.
- The demonstrations on the landing page (`app/_bars/`) use AI-generated footage of two fictional streamers (`public/video/caio.mp4` and `nina.mp4`) and of a game that does not exist (`game.mp4`), are labeled as a simulation and show only behavior the app has.
- The overlay styles on the landing page are captures of the app's own overlay code (`public/images/lp/<locale>/look-*.webp`), and the recap posters are the pictures the app exports from the contributor demo (`recap.webp` and `recap-year.webp`).
- The upload demonstration keeps a copy of each destination's recommended bitrates and of the app's math (`app/_bars/upload.ts`). `upload.test.ts` compares both with `../src/lib/estimates.ts` and `../src/platforms/<id>/destination.json`, so a change in the app has to reach the page.
- The clip demonstration records a short video in the visitor's browser. Nothing is uploaded, and in the app the clip comes from the optional local recording.
- Copy for features and caveats mirrors the app's labels (`../src/screens/SettingsScreen.tsx`, `EncodingScreen.tsx`, `ChatScreen.tsx`).
- [Real-world validation criteria](../docs/RELEASE-GATES.md). They are requirements, not evidence that a rehearsal took place. When documenting a rehearsal, record the platform, version/commit, date, scenario, environment and verifiable result before announcing validation.
- Architecture and features documented in `../README.md` and `../docs/`.
- MIT license in `../LICENSE`.
- There are no testimonials, public user numbers, commercial benchmarks or customer logos; they must not be fabricated.

## Product Principles

1. Explain the result before the technology.
2. Show the app working instead of piling up claims.
3. Be transparent about platform, upload and experimental features.
4. Lead with the download for the visitor's system and keep the other downloads visible.
5. Make beginners feel capable without pushing away experienced streamers.

## Accessibility & Inclusion

The site must work with a keyboard, respect reduced motion, keep WCAG AA contrast, use a clear semantic structure and stay usable on mobile and at 200% zoom.
