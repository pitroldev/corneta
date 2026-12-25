# Architecture: where a change belongs

Reference: 0.7.0 line. This map describes responsibilities and implementation contracts.

```text
OBS → local ingest (MediaMTX) → live program → destinations
                                  │            ├─ copy
                                  │            └─ renditions/shareable encode
                                  ├─ local recording (isolated child)
                                  └─ metrics/events → NDJSON session

React ↔ Tauri API/IPC ↔ Rust commands ↔ runtimes and providers
Reports: local read → analysis worker → hooks/models → replay/chat/UI
Next.js site/API: setup/OAuth/manifests, not live transport
```

## Review map

| Responsibility                               | Entry point and nearby tests                                                                                                                                                                                                                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IPC registration, windows, tray and shutdown | [lib.rs](../src-tauri/src/lib.rs), [commands.rs](../src-tauri/src/commands.rs) and [commands/](../src-tauri/src/commands/) (config/vault, encoders, OBS, chat/alerts, ingest/slate, live supervisor, reports and desktop).                                                                            |
| Media arguments, engine state                | [engine.rs](../src-tauri/src/engine.rs) and [engine/](../src-tauri/src/engine/) (hybrid policy, FFmpeg/MediaMTX args, ABR and runtime), [engine_policy.rs](../src-tauri/src/engine_policy.rs); tests in the modules.                                                                                  |
| Platforms: destinations, chat and accounts   | [src/platforms](../src/platforms/index.ts) (one `destination.json` per folder), [src-tauri/src/platforms](../src-tauri/src/platforms/mod.rs); see below.                                                                                                                                              |
| Encode reuse and program                     | [renditions.rs](../src-tauri/src/renditions.rs), [gpu_pipeline.rs](../src-tauri/src/gpu_pipeline.rs), [compositor.rs](../src-tauri/src/compositor.rs), [splicer.rs](../src-tauri/src/splicer.rs) and [splicer/](../src-tauri/src/splicer/) (FLV, Enhanced RTMP HEVC/AV1, AVC, slate, pump and tests). |
| A crop for each OBS scene                    | [obs/scene.rs](../src-tauri/src/obs/scene.rs), [engine/scenes.rs](../src-tauri/src/engine/scenes.rs) and [scene_crops.rs](../src-tauri/src/scene_crops.rs); see below.                                                                                                                                |
| Title, tags and cover of the live            | [stream_info.rs](../src-tauri/src/stream_info.rs) sends to each account what it accepts; [stream_cover.rs](../src-tauri/src/stream_cover.rs) stores the cover as the exact file YouTube receives.                                                                                                     |
| Isolated recording                           | [recorder](../src-tauri/src/recorder/): pure domain, disk, FFmpeg and tests kept separate.                                                                                                                                                                                                            |
| Reports and retention                        | [session](../src-tauri/src/session/): domain, storage, operations and tests.                                                                                                                                                                                                                          |
| Auth/vault, chat and resources               | [auth.rs](../src-tauri/src/auth.rs), [keys.rs](../src-tauri/src/keys.rs), [chat.rs](../src-tauri/src/chat.rs), [resources.rs](../src-tauri/src/resources.rs).                                                                                                                                         |
| Desktop/browser boundary                     | [api.ts](../src/lib/api.ts): selection facade; [api/](../src/lib/api/) separates contract, environment, IPC and demo.                                                                                                                                                                                 |
| Shared frontend state                        | [store.ts](../src/lib/store.ts): composition and persistence; [store/](../src/lib/store/) holds the types and the OAuth, chat and navigation slices.                                                                                                                                                  |
| Chat and settings                            | [ChatScreen.tsx](../src/screens/ChatScreen.tsx), [chat/](../src/screens/chat/), [SettingsScreen.tsx](../src/screens/SettingsScreen.tsx), [settings/](../src/screens/settings/).                                                                                                                       |
| Frontend reports                             | [report.ts](../src/lib/report.ts), [report.worker.ts](../src/lib/report.worker.ts), [reports](../src/screens/reports/), `report*` and `replay*` tests.                                                                                                                                                |
| Site and setup                               | [web/app/api](../web/app/api/), [web/lib/server](../web/lib/server/), tests next to the contracts.                                                                                                                                                                                                    |
| Contributor tooling                          | [contributor.mjs](../scripts/contributor.mjs), [with-env.mjs](../scripts/with-env.mjs), [fixture safety](../scripts/report-fixture-safety.mjs).                                                                                                                                                       |

## Ownership and shutdown

`AppState` holds the runtimes; `EngineRuntime` owns the MediaMTX/FFmpeg handles, the snapshot, the flags and the start generation. A session is claimed under the lock before the slow work; the generation stops a cancelled setup from installing processes from an old attempt. Do not replace this with a visual “starting” state.

Supervisors watch the running/paused/terminal-error flags. The shutdown path is the single place that ends the process trees, including the recorder. On Windows, [job.rs](../src-tauri/src/job.rs) also ends them if Corneta crashes and sets the priority of the ones that carry the stream. Closing to the tray does not stop the live. `join_target` adds a destination to a running live: it starts one more supervisor over the `LiveOutputs` kept by `EngineRuntime`, without touching the others, and repeats the journal's `meta` record with the new list of destinations; readers use the last one. A broadcast that Corneta opened on an account belongs to the generation that opened it. The user's stop ends it; an engine failure leaves it open for the next start, and [dropped.rs](../src-tauri/src/commands/dropped.rs) decides for how long. Recording/disk errors must not escalate the whole stream into an error: the priority is the stream, the report, the recorded chat and the video, in that order.

When reviewing async code, check lock duration, cancellation after every slow operation, queue limits, waiting on child processes and who owns the handle. Do not hold a `Mutex` across slow network/disk work without a demonstrated need; do not introduce an ownerless task that outlives shutdown.

## A crop for each OBS scene

A vertical destination can keep one crop for each OBS scene. The encoder loads every distinct crop in one filter graph, and a command on FFmpeg's stdin picks the one on screen, so no destination reconnects. The crops off screen cost nothing: `crop` only moves pointers and each layout scales once, after the choice.

The command cannot be sent when the scene event arrives, because the picture of that scene reaches FFmpeg from half a second to two seconds later. OBS stamps each frame with the time since the stream started, and Corneta receives those timestamps. `obs/scene.rs` works out when the first frame was drawn and puts every change on that clock: the start of the transition plus the point where the new scene is most of the picture. The command carries that time, and FFmpeg applies it to the right frame. When nobody saw the stream start, because OBS was already live, that moment is estimated from how much of the stream OBS has sent. While it is unknown, a change applies at once.

The pause screen always takes the general crop. The splicer tells when it switches between OBS and the pause screen, and on the way back the crop is the one of the scene OBS shows by then. FFmpeg builds the filters again when the colours of its input change, which drops the crop and the waiting commands; the pause screen carries the colours OBS uses by default to avoid that, and Corneta asks for the crop again when it still happens.

`CurrentProgramSceneChanged` fires at the end of a transition and `SceneTransitionStarted` at the start. Measured with OBS 33.0.3, the delay between drawing and sending a frame is 17 frames with NVENC, and with x264 it grows with the number of threads. Scene names are the key, so a scene renamed in OBS goes back to the general crop.

## Persistence, memory and interface

The current session uses schema 4, with reports capped at 32 MiB and chat at 16 MiB, and an official retention of 50 sessions. Pinned sessions come on top of those 50 and are never pruned. Only going live prunes reports or applies the recording space limit; `list_sessions` marks what the next live would remove, so that the interface warns first. Before a report goes, its summary is saved to `sessions/history.ndjson` ([history.rs](../src-tauri/src/session/history.rs)): the list of older lives and the retrospective read only that file. A report whose summary cannot be saved is not pruned. Listing reads bounded tails; video is a separate file. The Contributor profile does not prune external recording directories. The constants and tests in `session/domain.rs` are the executable reference; do not raise the limits just to hide a load case.

The frontend loads screens/modules on demand. The worker moves heavy parsing/analysis off the interaction path; replay keeps the clock, segments and chat pagination separate. A marker must not invalidate the whole page or recreate the player. On Windows, [page_visibility.rs](../src-tauri/src/page_visibility.rs) stops WebView2 from drawing a window that nobody can see, and [game_chat.rs](../src-tauri/src/game_chat.rs) puts the chat window over a borderless game: it stays on top, lets clicks through and is left out of screen captures. Preserve transferable buffers, bounded lists and narrow state subscriptions.

### Platforms

Each platform lives in its own folder, and the core only knows the registry.

- **Destinations** are data: each one is a `src/platforms/<id>/destination.json` (for example [`facebook`](../src/platforms/facebook/destination.json) and the RTMP [`custom`](../src/platforms/custom/destination.json)) with the order, color, icon, recommended preset, copy limits (including `acceptedCodecs` for Enhanced RTMP `hevc`/`av1`), whether it is experimental, the account that fills in the key, the setup order and capabilities such as `userServer` and `fallback`. The frontend gathers the folders with `import.meta.glob` ([`destinations.ts`](../src/platforms/destinations.ts)) and [`build.rs`](../src-tauri/build.rs) gathers the same files for the engine. A new destination is a folder with that file, plus its note and tagline in the dictionaries, without touching the Rust code or the screens; telemetry accepts the catalog ids.
- **Chat and accounts** are code. In Rust, each folder in [`src-tauri/src/platforms`](../src-tauri/src/platforms/mod.rs) implements `ChatProvider` (connection, sending, audience, moderation) and, if there is a login, `AccountProvider` (status, sign in and out, reading the key, title, tags, category and cover of the live, the account's channels, own credentials and automatic broadcast when going live); `chat.rs`, `auth.rs` and `commands.rs` keep the shared infrastructure and dispatch through the registry. In the frontend, [`src/platforms`](../src/platforms/index.ts) describes each platform's capabilities (channel normalization, how it sends, what moderation requires, how to read its own status) and `platforms/ui.ts` wires up each one's account panels and channel settings.
- [`registry.test.ts`](../src/platforms/registry.test.ts) fails if code outside the platform folders starts mentioning a platform id again.
- Each platform's network loops stay inside it; the reconnect supervisor, deduplication, session recording and the overlay belong to the core. The chat core defines the shared model (text, emote, GIF, sticker, link, mention and cheer fragments; highlights, replies, system lines, pinned messages, polls and modes), and third-party emotes (BTTV, FFZ, 7TV) live in [`platforms/emotes.rs`](../src-tauri/src/platforms/emotes.rs), used by Twitch and Kick.

### Frontend boundaries

`src/lib/api.ts` is the entry point used by the screens and the store. The `api/` directory separates four responsibilities:

- `types.ts`: the `CornetaApi` contract and shared payloads; command, event or format changes must stay in parity with Rust and with the demo.
- `native.ts`: Tauri invocations and subscriptions, dialogs and native resources. Every subscription returns its teardown function.
- `demo.ts`: browser simulation; its data and results do not prove a real stream, OAuth or local server.
- `runtime.ts`: Tauri detection and shared codes, including `START_CANCELLED`, which must stay identical to the Rust code regardless of language.

`src/lib/store.ts` creates a single Zustand instance per WebView. The slices in `store/oauth.ts`, `store/chat.ts` and `store/navigation.ts` receive the same `set`/`get` and the typed context in `store/types.ts`; they are not independent stores. The `saveChain` queue, the config revision, `persist` and `flushSave` belong to the composition in `store.ts`. Every config change must go through that queue; vault operations that depend on a freshly created namespace wait for `flushSave`. The `config://changed` sync applies incoming revisions without re-saving the same event, which avoids loops between windows.

The chat slice keeps the batch processing and the message/alert limits, plus the teardown of subscriptions and timers. The OAuth slice holds the configuration, modes and flow state; switching between own and official credentials is not the same as deleting them. The navigation slice keeps consumable focus, tab and screen requests. The tests in [store.slices.test.ts](../src/lib/store.slices.test.ts) cover credential deletion failures, sync without re-saving and chat batch cleanup; they do not replace a real run against the providers.

`ChatScreen.tsx` and `SettingsScreen.tsx` are the entry points and coordinators of their screens. `screens/chat/` groups accounts, sources, alerts, overlays, primitives and constants; `screens/settings/` groups BE RIGHT BACK, recording, the OBS test, shortcuts and previews. These components use the existing design system and the shared store/API. An extraction must not create another global subscription, config queue or persistent local copy of the same state.

## How to extract modules without stopping the product

Extract when you change a concrete responsibility: pure policy, external adapter and a controller with an explicit lifecycle. Keep the IPC contracts and events, use before/after behavior tests and do not mix an extraction with a format change. The session/recorder modules, the reports screen and the API/store boundaries above are existing examples. Environment parsing/invocation and fixture safety also have testable boundaries. Size alone does not justify rewriting media modules.

See also [configuration](CONFIGURATION.md), [network surface](NETWORK-SURFACE.md), [compatibility](COMPATIBILITY.md) and [performance](PERFORMANCE.md).
