# Performance contract

Reference: 0.7.0 line. The promise of fast response must be backed by scenarios and measurements, not by a universal “blazing fast” guarantee. Changes on the live path must compare before/after on the same hardware, mode and load.

## Automated gates

| Scenario           | Measurement / criterion                                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry bundle       | Up to 250 KiB gzip JS, 55 KiB gzip CSS and 256 KiB of other assets per static graph; each JS chunk up to 110 KiB gzip. `pnpm bundle:check`.                       |
| Long report        | 8 hours, 14,400 samples and four destinations. Parser/analyzer regression test with a 750 ms ceiling; not to be confused with first paint.                        |
| Local benchmark    | `pnpm benchmark:reports`: five warm-ups, 25 measurements, p50/p95/max; git-ignored JSON in `.artifacts/performance/report.json`. Synthetic p95 ceiling of 750 ms. |
| Production browser | `pnpm smoke:reports`: disposable Chromium, the real `dist` worker, fictitious data and heavy chat with bounded pagination. No accounts required.                  |
| Build              | `pnpm benchmark:build`: record cold/warm and versions; do not present different machines/caches as a code gain.                                                   |

The Node benchmark excludes fixture creation/serialization, disk, React, IPC and GPU. The existing unit test includes serialization in its timer: the numbers are not interchangeable. Keep the test's ceiling and investigate regressions before raising it. A local measurement identifies the scenario, tool and hardware; it does not certify real lives.

## Real-environment measurements

The synthetic evidence records the SHA-256 of the fixture and of the measured sources (`source.sourceTreeSha256`), plus the available HEAD. The hash includes local changes: HEAD alone does not identify a benchmark run on a modified tree. The file selection lives in `scripts/benchmark-source.mjs`; it normalizes CRLF to LF, sorts the paths and computes the SHA-256 of the hash manifest. Credentials and artifacts are left out. If the sources change during the run, the benchmark fails and does not write the result. To update the baseline, finish your edits, run it again and copy the measured JSON; do not reuse numbers from another tree.

Use these procedures to complement the synthetic gates. The criteria required for a distribution are in the [release gates](RELEASE-GATES.md); results from one run do not automatically approve another version or configuration.

| Measurement                     | Reproducible procedure                                                                                                                                                                            | Limit of the evidence                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Cold/warm startup               | Installer version/SHA; empty versus existing profile; 10 launches per condition; time to useful interaction, p50/p95. Keep the updater and network separate.                                      | Requires measuring the installed app; the parsing benchmark does not measure startup. |
| Open a report and mark a moment | Same report/volume; measure click → feedback/first content and analysis completion separately; confirm the player does not remount.                                                               | The smoke test covers behavior, not human perception or native latency.               |
| Chat under load                 | Same rate/volume and number of channels; measure scroll/send responsiveness, mounted elements and retention; do not confuse received messages with rendered ones.                                 | Synthetic scenarios must be complemented by native measurement.                       |
| CPU/GPU and memory              | Identical OBS/signal, resolution/FPS, destinations, copy/hybrid/encode; Corneta and each sidecar measured separately, including GPU memory.                                                       | Results depend on the stated hardware, driver and concurrent load.                    |
| Long live                       | At least 2 h in the initial run; capture a series after warm-up and compare sustained growth against volume and limits. For a distribution, follow the duration required by the publishing guide. | A single RSS spike does not show a leak; evaluate sustained growth.                   |
| Shutdown                        | Stop/close/cancel setup during a reconnect; check that ports/files are released and that the session's child processes are gone.                                                                  | Policy tests do not replace a real run.                                               |

Record the CPU/GPU model, RAM, Windows, driver, Node/Rust/WebView2/OBS, power plan, recording and relevant concurrent processes. Do not publish a hostname, personal path, token, chat or private window. Set the CPU/GPU/RSS budget after that baseline: made-up numbers can approve a regression or exclude hardware without evidence.

For a comparison, use at least three equivalent runs. A reproducible p95 regression above 20% deserves investigation, even below the absolute ceiling; that percentage is a review criterion, not an automatic failure on a shared runner. For memory, evaluate the slope after warm-up and the retention limits, not just the memory allocated at the end.

## GPU detection on portrait outputs

A local RTMP probe maps the first video track. If audio starts first, FFmpeg can report its codec without dimensions. Keep that codec until the decoded frame supplies its size. The stream mapping line alone does not establish the decoded size, especially for AV1. If the probe cannot resolve a supported input, retain the existing fallback.

Test a cold source cache with direct H.264 and AAC input, standby disabled and a portrait NVENC destination using a single crop. Connect at several points between keyframes. Compare the publisher's process CPU time over the same interval and verify the receiver's frame cadence, dimensions, audio and drop counters. Include a control in which both runs detect the GPU immediately. The standby splicer can already seed video dimensions, and an unchanged GPU decision should not produce this CPU saving. Also compare decoded output, since scaling on the GPU can change pixels. Report live CPU costs separately from offline processing time.

## Live relay startup

When both tracks can be copied and the video is known to be H.264, live RTMP and RTMPS relays use `-fpsprobesize 2` to shorten FFmpeg's frame rate estimate. This also applies to the outgoing copy of a shared H.264 rendition. Keep the normal byte and time limits for stream discovery. Audio can arrive more than a second before the first video keyframe. Shortening the whole probe can leave the relay without video.

In a disposable contributor checkout with the verified FFmpeg on PATH, run the audio-first regression test from the repository root.

```sh
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib shortened_probe_preserves_an_audio_first_h264_relay -- --ignored
```

For timing, feed the same synthetic 1080p30 and 1080p60 signal to both versions through local MediaMTX. Alternate launch order and use separate loopback receivers. Measure source launch to first decoded frame separately from the time spent probing after the first video packet. Compare audio, video, timestamps and advertised frame rate. Include direct and standby routes. Repeat with late audio, video without audio and non-H.264 inputs. Probe time alone cannot establish a change in sustained CPU use or throughput.

Conversions of live H.264 use `-fpsprobesize 5`. The NVIDIA decoder paces its output by the estimated frame rate, and five frames give the same estimate as the default 40.

## Time to the first picture

MediaMTX lists a path, and lets anybody read it, only after two seconds of media timestamps. It keeps no earlier frames, so a destination that connects between keyframes waits for the next one. Every stage that publishes a path would add both waits to the start of a live. Three rules avoid them.

- The splicer and the shared encoders publish the first packet of each track and continue two seconds later on the media clock. MediaMTX then lists the path at once. No destination receives the gap, because the path cannot be read before it is listed.
- The splicer queues the input while the destinations connect, until no new reader arrives for 200 ms and for 1.5 seconds at most. For the same reason, shared encoders on NVENC and x264 repeat a keyframe every half second at the start.
- Corneta reads the path list again when MediaMTX logs a new publisher or a closed connection. The 700 ms poll remains as a fallback. A feed counts as stalled only after 1.4 seconds without new bytes.

HEVC and AV1 inputs keep FFmpeg's full probe and start later.

Measure from the moment MediaMTX accepts OBS to the first data at a loopback receiver. Cover a copy, a portrait conversion and two destinations that share an encoder, at 30 and 60 fps, with the pause screen on and off. Include a source like the one OBS sends from NVENC: it has B-frames, but its parameter sets do not say how many. Repeat when OBS leaves and returns during the live. Every receiver must see increasing timestamps, audio from the start and the same offset between picture and sound.

## Frame choice in conversions

`pick_frames` in [args.rs](../src-tauri/src/engine/args.rs) chooses the frames of each conversion before anything scales them. With `-r` alone, FFmpeg scales every frame, drops the spare ones and leaves a 60 to 30 fps picture about 50 ms behind the sound. The `fps` filter rounds to a fixed grid and stutters when frames fall halfway between two slots. If you change the expression, test several phases between source and output in a disposable contributor checkout.

```sh
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib picked_frames -- --ignored
```

## Streaming under CPU load

Windows favors the program in the foreground. When a game fills every CPU thread, programs at normal priority get almost no time. The stream then falls below real time, even when every destination is a copy, and the pause screen takes over because the input looks stalled. During a live, Corneta, MediaMTX and the FFmpeg processes that carry the stream run one step above normal. A job object in [job.rs](../src-tauri/src/job.rs) sets this priority because each sidecar also waits for a hidden console process. Corneta returns to normal when the live ends and keeps any other priority that the user chose for it. Work that the stream does not wait for, such as clips, replay preparation, frame previews and the full loop of a pause video, stays at normal priority. So does the recorder: MediaMTX queues its packets while it waits.

To measure it, hold the foreground with a program that fills every CPU thread and compare media time with wall time at a loopback receiver. Run the OBS stand-in, the receiver and the measuring script above that load, so that only Corneta's share shows up. Start the load during a live, then go live while it runs. Inspect the picture, because a receiver also gets data while the pause screen is on. Check that a recording of at least a minute under load keeps every frame. Record the work the load completes as well, because the stream must not slow the game down.

## Interface during a live

WebView2 receives no message when its window is minimized or hidden and would keep drawing at the monitor's refresh rate during the whole live. [page_visibility.rs](../src-tauri/src/page_visibility.rs) tells it when nobody can see a window. While another program has the focus, `data-window-inactive` stops endless animations and gliding meters. They would redraw the window on the GPU that runs the game and encodes the stream.

A hidden page still has work to do: global shortcuts pass through it. Chromium gives hidden pages idle CPU priority and one timer tick per second, so the `additionalBrowserArgs` in [tauri.conf.json](../src-tauri/tauri.conf.json) turn both off. Every window of the app must use the same arguments, or WebView2 does not open it. Chromium also refuses to start the first sound of a hidden page, so the question reader keeps the main page visible while it is on.

Compare the CPU and GPU use of all WebView2 processes with the window focused, unfocused, minimized and in the tray. Use cycle counts (`QueryProcessCycleTime`). Tick-based process times miss work that starts after a clock tick and ends before the next one. Also time a call from the minimized page to the backend and back while another program fills the CPU.

## Chat benchmark

Run `pnpm benchmark:chat` in a disposable contributor checkout. It reports p50 and p95 in Node for two synthetic workloads.

- Live question grouping retains 400 messages with 10% questions and replaces three messages per refresh. It measures 3,000 refreshes after 1,000 warm-ups, including the array slice.
- Replay parses 100,000 messages from a UTF-8 buffer with and without a user removal at the end. Each case measures 25 parses after five warm-ups, including moderation and sorting.

Compare at least three runs per revision on the same machine. These timings exclude fixture generation, IPC, rendering, video and streaming.

## Replay startup

Run `pnpm benchmark:replay` in the disposable contributor checkout after preparing the verified media tools. The short clips check first-frame delivery through the native HTTP server. To exercise index creation, run the ignored media comparison as well.

```powershell
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib virtual_seek_index_matches_ffmpeg -- --ignored --test-threads=1
```

The player can build a temporary MP4 segment index during automatic preparation and for compatible unprepared recordings. For a finished file it reads the MP4 random-access table (`mfra`), checks that the tracks agree on fragment offsets and inspects the first and last fragments. It uses the table for intermediate boundaries. This keeps the read count independent of the number of fragments. A recording without a footer uses a bounded scan of the fragment headers. The player never edits the file.

The index supports up to two tracks and 16,384 fragments. Building it uses an 8 KiB header buffer and at most 609 KiB of temporary table data. The retained index occupies less than 393 KiB per open grant, separate from the 64 KiB per-request read buffer. The time budget between fragments grows by 1 ms per 4 MiB of file size, with a 250 ms minimum and a 1 second maximum. A single disk read may outlast the budget. If the layout is unsupported, the table checks fail or indexing times out, the player waits for any active preparation and otherwise uses the original bytes.

During automatic preparation, the recorder checks the same fragment table for a complete two-track recording. It reads packets in file order when each fragment fits within 4 MB and 4.5 seconds on both tracks. Larger video runs can hide the first audio packet during FFmpeg's initial probe and shift playback timestamps. Manual repair, incomplete tables and unsupported layouts keep the normal FFmpeg read order and `+faststart`.

For eligible recordings, the recorder reserves 64 KiB plus 3 KiB per second of media for the final MP4 index. It uses this path only when the reservation fits within 1% of the original file and 128 MiB. This avoids moving the media a second time. Unused space remains as padding. If FFmpeg reports that the index does not fit, the recorder discards the temporary output, rechecks the original and free space, and retries once with `+faststart`. Both attempts share the preparation deadline.

A playing preview keeps its open file until the next pause, seek, stall, playback error, end of the segment or navigation away. The original can continue to occupy disk space until that point. Verify that a sequence of rapid seeks reaches the last requested position during playback and while paused. Test continuous playback across preparation, the transition to the next segment and release of the old playback URL.

For long recordings, measure from requesting the playback source through the first displayed frame. Include index creation and count HTTP requests. Measure subsequent seeks and completion of the background remux separately. Confirm the player restores the position on the prepared file and manual preparation still releases the original. Include a slow drive and a cold file cache before making a cross-machine performance claim.

## Isolated telemetry benchmark

In a disposable clone, with dependencies installed and no real `.env` files, run:

```sh
pnpm benchmark:telemetry
```

By default it uses Microsoft Edge on Windows and three repetitions. For another Chromium or another count between 1 and 10, pass the executable and the count as arguments: `pnpm benchmark:telemetry CHROMIUM_PATH 3`. The process uses the contributor environment, a temporary profile and its own build without the app's Vite config and without source maps; it does not open Corneta, OBS or accounts. SDK requests go to a collector on `127.0.0.1`, which discards the bodies. Non-local requests are blocked, and any attempt invalidates the result.

Each scenario compares both purposes explicitly turned off against both turned on, using only fictitious identification and events:

| Scenario              | Load                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Normal                | 24 events spaced 30 ms apart, plus one synthetic exception every ten events                                                    |
| Burst                 | 5,000 events back to back, plus 500 synthetic exceptions                                                                       |
| Collector unavailable | The same burst, with local HTTP 503 responses and observation for at least 3.5 s; this is not a network outage on the computer |
| Delayed SDK           | The same burst before the SDK load is released, artificially delayed by 400 ms                                                 |

The JSON in `.artifacts/performance/telemetry.json` records versions, hardware without the hostname, source hashes, import/initialization time, call cost, timer delays and `requestAnimationFrame` intervals, long tasks, JavaScript heap before/after an explicit GC, drops and queue peaks. The call timer excludes creating the fictitious data and sampling the diagnostics; responsiveness covers the whole load. There is no universal time limit: compare at least three equivalent runs. The command fails on verifiable invariants — import/send with everything off, facade queue above 64, more than one pending delivery, unfinished local work, retries held in the SDK or an attempt at external traffic — and not on millisecond variation on a shared machine.

The real SDK is `posthog-js/dist/module.no-external`, with the application's options except for the local destination. In the synthetic document, `webdriver` is off, the `HeadlessChrome` marker is removed from the user agent, `userAgentData` is absent and DNT is `0`: this represents an ordinary WebView and keeps the SDK's automation filtering from turning the measurement into calls dropped before sending. The on conditions must send to the local collector, including in the 503 scenario. This simulation does not test real DNT or automation policies.

The SDK's retry queue is measured separately and must stay empty, consistent with the transport's single-attempt policy. This does not allow recalling a request already sent, nor does it prove consent revocation on every path; dedicated tests cover that contract. The HTTP cache is off and each measurement uses a new document, but the browser process and system caches stay warm. These numbers **do not measure full app startup**, IPC, stream CPU/GPU or native RSS, nor do they prove the absence of leaks. The conditional-loading recommendations guide the separation between importing the facade, loading the SDK and processing events; they do not justify concluding that the whole interface got faster.

## Implementation invariants

Do not block the stream on collection, disk, reports or telemetry. Preserve bounded queues, planned dropping, cancellation, rendition reuse, frame pools and recorder isolation. In React, preserve lazy loading, conditional imports, the worker, virtualized/paginated chat and narrow state subscriptions. Less code does not prove less CPU; an unbounded cache can trade time for a leak.
