import type { reports as pt } from "./reports-pt";
export const reports: Record<keyof typeof pt, string> = {
  "cut.changed": "Edited",
  "cut.default": "Default",
  "cut.pending": "{n} with pending changes",
  "cut.review": "Review",
  "cut.discard": "Discard changes",
  "cut.applyAll": "Apply changes",
  "cut.files.one": "1 file",
  "cut.files.other": "{count} files",
  "cut.reviewHint": "Review the preview before exporting.",
  "cut.clip": "Clip to adjust",
  "cut.title": "Smart framing",
  "cut.applied": "Applied",
  "cut.reset": "Reset",
  "cut.find": "Find camera",
  "cut.scanning": "Scanning {n}/5 · Cancel",
  "cut.error":
    "Could not analyze the video. Check replay playback and retry. The default crop is still available.",
  "cut.hint":
    "Analyze five frames of this clip locally. Choose what stays in the portrait video.",
  "cut.frame": "Source frame and crop regions",
  "cut.preview": "Portrait preview",
  "cut.center": "Center",
  "cut.split": "Camera + content",
  "cut.found":
    "Found a face in a stable position. Check the camera in yellow and the content in white.",
  "cut.noFace": "No stable face found. You can adjust both regions manually.",
  "cut.camera": "Camera",
  "cut.main": "Content",
  "cut.apply": "Apply to clip",
  "cut.x": "Horizontal",
  "cut.y": "Vertical",
  "cut.zoom": "Visible area",
  "cut.height": "Camera height",
  "cut.unsaved": "Apply this preview to use it in the export.",
  "reports.clips.invalidFolder":
    "Cannot write to this folder. Choose another folder.",
  "replay.delete.retry": "Retry deletion",
  "replay.chat.failed": "Could not load chat for this part of the replay.",
  "replay.chat.retry": "Retry",
  "reports.history.selection": "CSV · {count} sessions",
  "reports.history.range":
    "Trends and CSV use {count} sessions, from {first} to {last}.",
  "reports.history.stop": "Cancel CSV",
  "reports.history.stopped": "CSV export cancelled.",
  "reports.clips.invalid":
    "{name} exceeds the limit of {max} parts. Shorten the window or adjust the selection.",
  "reports.clips.retry": "Retry failed clips ({count})",
  "reports.clips.split": "Export in {count} batches",
  "reports.clips.needMore": "Free up another {mb} MB in this folder.",
  "analysis.advice.app.cpu":
    "Close {app} before the next stream, or give it less to do (fewer tabs, nothing downloading). If it's a game, cap the frame rate or lower the physics.",
  "analysis.advice.app.gpu":
    "Leave some graphics-card headroom for OBS: if {app} is a game, cap the frame rate or lower shadows and effects; if it isn't, close it before the stream.",
  "analysis.advice.app.memory":
    "Before the stream, close tabs and apps you're not using. If {app} keeps growing, close and reopen it before you go live.",
  "analysis.advice.encoding":
    "In OBS, lower the resolution or frame rate under Settings → Video. If available, pick your graphics-card encoder under Settings → Output.",
  "analysis.advice.local":
    "Restart OBS and Corneta before the next stream. If it happens again, check that only one OBS is sending video to Corneta.",
  "analysis.advice.network":
    "Test your upload before the next stream. If it is fluctuating, lower the bitrate on the Quality screen or remove one platform.",
  "analysis.advice.platform":
    "Check that channel's stream key and the platform status page. If it happens again only there, reconnect the account.",
  "analysis.advice.render":
    "Lighten that scene in OBS: disable hidden sources, use fewer filters and avoid several animated videos at once.",
  "analysis.advice.signal":
    "Check that OBS stayed open, streaming and pointed at Corneta — nobody watching had a picture that whole stretch.",
  "analysis.advice.unknown": "Check the signals in this stretch.",
  "analysis.cause.app.cpu": "{app} used almost all of the processor",
  "analysis.cause.app.gpu": "{app} used almost all of the graphics card",
  "analysis.cause.app.memory":
    "{app} used a lot of memory while it was nearly full",
  "analysis.cause.encoding": "OBS couldn't prepare every frame in time",
  "analysis.cause.local": "The video lost pace between OBS and Corneta",
  "analysis.cause.network": "Your connection to the platforms got shaky",
  "analysis.cause.platform": "The connection to {target} became unstable",
  "analysis.cause.render": "OBS took too long to assemble the picture",
  "analysis.cause.signal": "Video stopped arriving from OBS",
  "analysis.cause.unknown": "There isn't enough data to name a cause yet",
  "analysis.confirm.unknown":
    "Next stream, open this report again: if the stretch doesn't come back, it was a one-off.",
  "analysis.confirm.app.gpu":
    "Do a short stream with {app} capped on frame rate or closed. If the next report doesn't show OBS skipping frames, that was it.",
  "analysis.confirm.app.cpu":
    "Do a short stream without {app} open. If the next report comes out clean, that was it.",
  "analysis.confirm.app.memory":
    "Close and reopen {app} before the next stream. If memory stays off the ceiling on the machine chart, that was it.",
  "analysis.confirm.render":
    "Take one heavy source out of the scene (browser, camera with filters) and do a short stream. If OBS stops skipping frames, it was the scene.",
  "analysis.confirm.encoding":
    "Lower the resolution or frame rate in OBS and do a short stream. If OBS stops skipping frames, the video was too heavy for the PC.",
  "analysis.confirm.local":
    "Restart OBS and Corneta before the next stream. If the stretch doesn't come back, that was it.",
  "analysis.confirm.network":
    "Test your upload on the Quality screen before the next stream. If it wobbles there, the connection is the spot.",
  "analysis.confirm.platform":
    "Next stream, watch whether it's only {target} again. Twice in a row on the same platform is the platform; if it moves, it's your route.",
  "analysis.confirm.signal":
    "Check that OBS stayed open and pointed at Corneta. If the stretch lines up with a scene switch or OBS freezing, that's where it is.",
  "analysis.event.cpuHigh": "CPU at {pct}%",
  "analysis.event.end": "Stream ended",
  "analysis.event.error": "{target} hit an error",
  "analysis.event.marker": "📍 {label}",
  "analysis.event.reconnect": "{target} reconnected",
  "analysis.event.recover": "{target} came back",
  "analysis.event.signalLost": "{target} lost the OBS signal",
  "analysis.event.start": "Stream started",
  "analysis.highlight.bits": "{user}: {n} bits",
  "analysis.highlight.requests": "{count} people asked for a clip in 10 s",
  "analysis.highlight.reactions": "{count} people reacted in 10 s",
  "analysis.highlight.activity":
    "Spike of {count} messages in 10 s · no chat text",
  "analysis.highlight.raid": "Raid from {user} (+{n})",
  "analysis.highlight.subgift": "{user} gifted {n} subs",
  "analysis.highlight.superchat": "Big Super Chat from {user}",
  "analysis.highlight.viewerJump": "+{delta} people showed up at once",
  "analysis.parse.alert.userFallback": "someone",
  "analysis.parse.marker.labelFallback": "Marker",
  "analysis.signal.appCpu": "{app} reached {pct}% of the processor",
  "analysis.signal.appGpu": "{app} reached {pct}% of the graphics card",
  "analysis.signal.appMemory": "{app} used {gb} GB of memory",
  "analysis.signal.bitrateDrop": "The outgoing quality dropped in this stretch",
  "analysis.signal.cpu": "The processor reached {pct}%",
  "analysis.signal.gpu": "The graphics card reached {pct}%",
  "analysis.signal.memory": "Memory reached {pct}%",
  "analysis.signal.obsCongested":
    "The feed from OBS to Corneta became constrained ({pct}%)",
  "analysis.signal.obsRender": "OBS took up to {ms} ms to assemble each frame",
  "analysis.signal.obsSignalLost": "OBS stopped sending video",
  "analysis.signal.outputSkipped":
    "OBS couldn't prepare {count} frames for delivery",
  "analysis.signal.reconnected": "{targets} had to reconnect",
  "analysis.signal.renderSkipped":
    "OBS couldn't assemble {count} frames in time",
  "analysis.signal.targetDropped":
    "The platforms lost {count} frames in this stretch",
  "analysis.verdict.app.detail":
    "Across {n} {stretch}, {app} competed with the video at the same time frames fell behind.{brief}",
  "analysis.verdict.app.title": "{app} left too little room for the stream",
  "analysis.verdict.brief":
    " It was quick ({sec}s in total) — chances are nobody watching even noticed.",
  "analysis.verdict.clean.detail": "Didn't spot any trouble in this one.",
  "analysis.verdict.clean.title": "Clean stream",
  "analysis.verdict.encoding.detail":
    "Across {n} {stretch}, OBS couldn't prepare every frame in time.{brief} Lower the resolution or frame rate in OBS to leave more headroom.",
  "analysis.verdict.encoding.title":
    "The video became too heavy for the computer",
  "analysis.verdict.encoding.title.brief":
    "A quick stutter while preparing video",
  "analysis.verdict.local.detail":
    "Across {n} {stretch}, the video lost pace before it even left your computer.{brief}",
  "analysis.verdict.local.title": "Video stuttered between OBS and Corneta",
  "analysis.verdict.network.detail":
    "Across {n} {stretch}, quality dropped or more than one platform reconnected at the same time.{brief}",
  "analysis.verdict.network.title":
    "Your connection to the platforms got shaky",
  "analysis.verdict.network.title.brief": "A quick delivery fluctuation",
  "analysis.verdict.platform.detail":
    "Across {n} {stretch}, only one platform was affected. That points to the channel connection, but doesn't confirm which end caused it.{brief}",
  "analysis.verdict.platform.title": "One platform lost pace",
  "analysis.verdict.render.detail":
    "Across {n} {stretch}, OBS took too long to assemble the picture. Lighten the scene, use fewer filters or avoid several animated videos together.{brief}",
  "analysis.verdict.render.title": "OBS took too long to assemble the picture",
  "analysis.verdict.signal.detail":
    "{n} {stretch} with no video coming in from OBS — everyone watching was stuck on a frozen frame.",
  "analysis.verdict.signal.title": "The OBS signal dropped",
  "analysis.verdict.windows.detail": "Check the details for each one below.",
  "analysis.verdict.windows.title": "{n} {patch}",
  "analysis.why.delay.same": "At the same moment,",
  "analysis.why.delay.after": "{sec}s later,",
  "analysis.why.app.gpu": "{app} held {pct}% of the graphics card",
  "analysis.why.app.cpu": "{app} held {pct}% of the processor",
  "analysis.why.app.memory":
    "{app} reached {gb} GB with the PC's memory at {pct}%",
  "analysis.why.effect.render":
    "{delay} OBS skipped {count} frames while assembling the scene",
  "analysis.why.effect.encode": "{delay} OBS couldn't encode {count} frames",
  "analysis.why.effect.renderLag":
    "{delay} OBS started taking up to {ms} ms per frame",
  "analysis.why.effect.dropped":
    "{delay} the platforms went without {count} frames",
  "analysis.why.mech.render":
    "OBS skipped {count} frames while assembling the scene",
  "analysis.why.mech.encode": "OBS couldn't encode {count} frames",
  "analysis.why.mech.renderLag": "OBS started taking up to {ms} ms per frame",
  "analysis.why.mech.dropped": "The platforms went without {count} frames",
  "analysis.why.scope.pcOnly":
    "Your connection and the platforms stayed fine — the bottleneck was inside the PC",
  "analysis.why.scope.allTargets": "Every platform felt it at the same time",
  "analysis.why.scope.oneTarget":
    "Only {target} felt it; the others stayed fine",
  "analysis.why.machine.gpu":
    "The graphics card was at {pct}%, but no single app explains it",
  "analysis.why.machine.cpu":
    "The processor was at {pct}%, but no single app explains it",
  "analysis.why.machine.memory": "The PC's memory was at {pct}%",
  "analysis.why.machine.headroom":
    "The graphics card and processor had headroom",
  "analysis.why.own.obs.gpu": "OBS itself reached {pct}% of the graphics card",
  "analysis.why.own.obs.cpu": "OBS itself reached {pct}% of the processor",
  "analysis.why.own.corneta.gpu":
    "Corneta itself reached {pct}% of the graphics card",
  "analysis.why.own.corneta.cpu":
    "Corneta itself reached {pct}% of the processor",
  "analysis.why.local.congested":
    "The feed from OBS to Corneta was held back at {pct}%",
  "analysis.why.local.beforeInternet":
    "This happens before the video leaves the PC — your connection and the platforms aren't part of it",
  "analysis.why.network.reconnect": "{targets} reconnected at the same time",
  "analysis.why.network.bitrate":
    "The outgoing quality dropped for every platform at once",
  "analysis.why.network.pcFine":
    "OBS and the PC were fine — the trouble started after the video left here",
  "analysis.why.network.limit":
    "With this data I can't tell your connection, the route and the platform apart",
  "analysis.why.platform.limit":
    "It could be the route to {target} or the platform itself — this data can't separate the two",
  "analysis.why.signal.stopped": "OBS stopped sending video to Corneta",
  "analysis.why.signal.blank":
    "Every platform went without a picture at the same time",
  "analysis.verdict.patch.one": "rough patch",
  "analysis.verdict.patch.other": "rough patches",
  "analysis.verdict.stretch.one": "stretch",
  "analysis.verdict.stretch.other": "stretches",
  "reports.channel.audienceLatest": "Last reading: {status}",
  "reports.channel.audienceUnavailable":
    "audience unavailable for this reading",
  "reports.alerts.bitsTotal": "bits total",
  "reports.alerts.kind.follow.one": "follow",
  "reports.alerts.kind.follow.other": "follows",
  "reports.alerts.kind.member.one": "member",
  "reports.alerts.kind.member.other": "members",
  "reports.alerts.kind.raid.one": "raid",
  "reports.alerts.kind.raid.other": "raids",
  "reports.alerts.kind.resub.one": "resub",
  "reports.alerts.kind.resub.other": "resubs",
  "reports.alerts.kind.sub.one": "sub",
  "reports.alerts.kind.sub.other": "subs",
  "reports.alerts.kind.subgift.one": "gift",
  "reports.alerts.kind.subgift.other": "gifts",
  "reports.alerts.kind.superchat.one": "superchat",
  "reports.alerts.kind.superchat.other": "superchats",
  "reports.alerts.kind.charity.one": "charity donation",
  "reports.alerts.kind.charity.other": "charity donations",
  "reports.alerts.kind.gift.one": "gift",
  "reports.alerts.kind.gift.other": "gifts",
  "reports.alerts.kind.kicks.one": "KICKs gift",
  "reports.alerts.kind.kicks.other": "KICKs gifts",
  "reports.alerts.kind.reward.one": "redemption",
  "reports.alerts.kind.reward.other": "redemptions",
  "reports.alerts.kind.streak.one": "watch streak",
  "reports.alerts.kind.streak.other": "watch streaks",
  "reports.alerts.kind.upgrade.one": "continued gift sub",
  "reports.alerts.kind.upgrade.other": "continued gift subs",
  "reports.alerts.title": "Stream alerts",
  "reports.alerts.topRaid": "🚀 Biggest raid: {user} (+{n})",
  "reports.bitrate.title": "Bitrate per platform (Mbps)",
  "reports.channel.avg": "avg",
  "reports.channel.peak": "peak",
  "reports.channel.share": "{pct}% of viewers",
  "reports.channels.followersNote":
    "💜 Followers come from the platform's own counter, so it's the net number: anyone who unfollowed during the stream comes off it. It may not match the alert count from Streamlabs/StreamElements.",
  "reports.channels.oldChatNote":
    "💬 This stream is from before I started counting chat per channel, so only the total shows up here. From your next one on, chat comes split by channel too.",
  "reports.channels.title": "Viewers by channel",
  "reports.channels.unattributed":
    "{n} alert(s) with no channel attached (they came from Streamlabs/StreamElements, which don't say which channel they're from).",
  "reports.chart.allChannels": "All channels together:",
  "reports.chat.series": "msgs/min",
  "reports.chat.summary": "Total {total} · peak {peak}/min · average {avg}/min",
  "reports.chat.title": "Chat activity (msgs/min)",
  "reports.clips.action": "Export MP4 clips",
  "reports.clips.action.hint":
    "Cut every selected moment from the recording into one folder in one pass",
  "reports.clips.cancel": "Cancel batch",
  "reports.clips.cancelling": "Cancelling…",
  "reports.clips.exportMore": "Export another batch",
  "reports.clips.format.copy.desc":
    "Instant stream copy, lossless quality and near-zero CPU.",
  "reports.clips.format.copy.title": "16:9 Original",
  "reports.clips.format.label": "Output format",
  "reports.clips.format.vertical.desc":
    "Portrait crop ready for Shorts, TikTok and Reels using hardware encoding when available.",
  "reports.clips.format.vertical.splitDesc":
    "Applies your Camera + Gameplay split framing ready for Shorts, TikTok and Reels.",
  "reports.clips.format.vertical.title": "9:16 Vertical",
  "reports.clips.liveBlocked":
    "Wait until the stream ends to export 9:16 clips — only fast 16:9 copy cuts run while live.",
  "reports.clips.modal.subtitle":
    "Pick the moments, window around each one and format — everything saves numbered into a single folder.",
  "reports.clips.modal.title": "Export MP4 clips",
  "reports.clips.openFolder": "Open clips folder",
  "reports.clips.progress.working":
    "{done} of {total} finished · {active} running · {failed} failed",
  "reports.clips.result.cancelled.one": "1 clip saved before cancelling.",
  "reports.clips.result.cancelled.other":
    "{count} clips saved before cancelling.",
  "reports.clips.result.done.one": "1 MP4 clip saved to the chosen folder.",
  "reports.clips.result.done.other":
    "{count} MP4 clips saved to the chosen folder.",
  "reports.clips.result.partial": "{saved} saved, {failed} failed to cut.",
  "reports.clips.select.all": "All",
  "reports.clips.select.heading": "Moments ({selected} of {total})",
  "reports.clips.select.markers": "Markers only",
  "reports.clips.select.none": "None",
  "reports.clips.select.suggestions": "Suggestions only",
  "reports.clips.select.noReaction":
    "No strong chat reaction. Select an event if you want to clip it.",
  "reports.clips.start": "Choose folder and export",
  "reports.clips.summary.count.one": "1 clip ready to cut",
  "reports.clips.summary.count.other": "{count} clips ready to cut",
  "reports.clips.summary.empty": "Pick at least one moment above.",
  "reports.clips.summary.estimate":
    "Total {dur} · estimated output ~{mb} MB · {free} MB free required",
  "reports.clips.summary.merged.one": "1 nearby moment merged",
  "reports.clips.summary.merged.other": "{count} nearby moments merged",
  "reports.clips.window.label": "Window around each moment",
  "reports.clips.window.option": "{pre}s before + {post}s after",
  "reports.copyTime": "Copy timestamp",
  "reports.copyTime.done": "Copied the timestamp.",
  "reports.csv.history.avgAudience": "avg_audience",
  "reports.csv.history.bits": "bits",
  "reports.csv.history.chatMessages": "chat_messages",
  "reports.csv.history.date": "date",
  "reports.csv.history.durationMin": "duration_min",
  "reports.csv.history.followersGained": "followers_gained",
  "reports.csv.history.mode": "mode",
  "reports.csv.history.peakAudience": "peak_audience",
  "reports.csv.history.platforms": "platforms",
  "reports.csv.history.problemWindows": "rough_patches",
  "reports.csv.history.raidViewers": "raid_viewers",
  "reports.csv.history.raids": "raids",
  "reports.csv.history.start": "start",
  "reports.csv.history.subs": "subs",
  "reports.csv.history.verdict": "verdict",
  "reports.csv.moments.label": "label",
  "reports.csv.moments.liveTime": "stream_time",
  "reports.csv.moments.recordingTime": "recording_time",
  "reports.csv.moments.type": "type",
  "reports.csv.series.bitrateKbpsFor": "bitrate_kbps_{target}",
  "reports.csv.series.chatPerMin": "chat_per_min",
  "reports.csv.series.chatPerMinFor": "chat_per_min_{source}",
  "reports.csv.series.clock": "clock",
  "reports.csv.series.cpuPct": "cpu_pct",
  "reports.csv.series.droppedFor": "dropped_{target}",
  "reports.csv.series.gpuPct": "gpu_pct",
  "reports.csv.series.memoryPct": "memory_pct",
  "reports.csv.series.obsCongestionPct": "obs_congestion_pct",
  "reports.csv.series.obsRenderMs": "obs_render_ms",
  "reports.csv.series.relTimeS": "rel_time_s",
  "reports.csv.series.stateFor": "state_{target}",
  "reports.csv.series.watchingLastKnownFor": "watching_last_known_{source}",
  "reports.delta.pct": "{pct}% vs last stream",
  "reports.delta.same": "same as last stream",
  "reports.detail.back": "Back",
  "reports.detail.delete": "Delete",
  "reports.detail.delete.confirm": "Sure?",
  "reports.detail.delete.error":
    "Couldn't delete the report — the file is still in the folder. Try again, or open the folder and delete it by hand.",
  "reports.detail.deleted": "Deleted that report.",
  "reports.detail.download": "Download",
  "reports.detail.error.title": "I couldn't open this stream",
  "reports.detail.error.read":
    "Couldn't read this report — the file may be damaged.",
  "reports.detail.heading": "Stream on {date}",
  "reports.detail.loading": "Loading report",
  "reports.detail.mode": "{mode} mode",
  "reports.detail.recap": "Build recap",
  "reports.download.anon.desc":
    "Swaps whoever showed up for “someone”. Use it when you're sending this to a sponsor or an agency — every number stays.",
  "reports.download.anon.title": "No viewer names",
  "reports.download.csv.desc":
    "The whole stream, one row every ~2s, ready for Excel.",
  "reports.download.csv.label": "Spreadsheet (CSV)",
  "reports.download.error": "Couldn't save the report: {err}",
  "reports.download.html.desc":
    "Opens in any browser, offline. For a PDF: open it and use Print → Save as PDF.",
  "reports.download.html.label": "Web page (HTML)",
  "reports.download.json.desc":
    "The report already crunched, to plug into your own tool.",
  "reports.download.json.label": "Data (JSON)",
  "reports.download.modal.name": "Download report",
  "reports.download.saved": "Saved your report.",
  "reports.file.history": "corneta-history",
  "reports.file.live": "corneta-live",
  "reports.file.momentsSuffix": "-moments",
  "reports.file.seriesSuffix": "-series",
  "reports.dur.hours": "{h}h{m}",
  "reports.dur.minutes": "{m}min",
  "reports.events.title": "Events",
  "reports.error.retry": "Try again",
  "reports.highlights.chartHint":
    "The chart markers match the moments listed below.",
  "reports.highlights.note":
    "Times start at the beginning of the stream. Previews start up to 30 s before a chat reaction. Select raids, alerts and audience changes manually.",
  "reports.highlights.more.one": "Show 1 more moment",
  "reports.highlights.more.other": "Show {count} more moments",
  "reports.highlights.title": "Stream reactions and events",
  "reports.history.busy": "Building…",
  "reports.history.button": "Export history (CSV)",
  "reports.history.error.none":
    "Couldn't read a single stream — use Open folder to check the files.",
  "reports.history.error.save": "Couldn't export the history: {err}",
  "reports.history.ok.all": "{n} stream(s) in the spreadsheet",
  "reports.history.ok.some":
    "Exported {n} stream(s) — left out {bad} I couldn't read",
  "reports.html.docTitle": "{title} — Corneta",
  "reports.html.followersNote":
    "Followers come from the platform's own counter: it's the net number (anyone who unfollowed comes off it).",
  "reports.html.footer":
    "Made by Corneta on {date} · multistream that runs on your PC",
  "reports.html.highlights.note":
    "Times count from when the stream started — use them to find the moment in the VOD.",
  "reports.html.highlights.title": "Highlights",
  "reports.html.table.channel": "Channel",
  "reports.html.table.chat": "Chat",
  "reports.html.table.followers": "Followers",
  "reports.html.table.share": "Share",
  "reports.html.tag": "Corneta · stream report",
  "reports.html.viewers.title": "Live viewers",
  "reports.list.empty.body":
    "When your stream ends, I build the report right here.",
  "reports.list.empty.title": "No streams yet",
  "reports.list.error.body":
    "The reports folder did not respond. Your files are still on your computer.",
  "reports.list.error.title": "I couldn't load your streams",
  "reports.list.archive": "Earlier streams",
  "reports.list.archiveCount.one": "1 more stream in your archive",
  "reports.list.archiveCount.other": "{count} more streams in your archive",
  "reports.list.kicker": "After the stream",
  "reports.list.latest": "Latest stream",
  "reports.list.noData":
    "No numbers for this stream — open it to see what got recorded.",
  "reports.list.openStory": "Open the stream story",
  "reports.list.openFolder": "Open folder",
  "reports.list.result": "Recap",
  "reports.list.subtitle":
    "Replay each stream: where people showed up, where they left, and the minute it choked.",
  "reports.list.title": "Your streams",
  "reports.machine.dangerLine": "danger zone",
  "reports.machine.memory": "Memory",
  "reports.machine.title": "Machine load (%)",
  "reports.marker.error": "● error",
  "reports.marker.noSignal": "● no signal from OBS",
  "reports.marker.reconnect": "● reconnect",
  "reports.mode.hybrid": "Smart",
  "reports.mode.passthrough": "Straight up",
  "reports.mode.perPlatform": "All out",
  "reports.moments.chapters.action": "Copy YouTube chapters",
  "reports.moments.chapters.copied":
    "Copied {count} chapters — paste them into the video description.",
  "reports.moments.chapters.copyError":
    "Couldn't copy the chapters. Try again.",
  "reports.moments.chapters.hint":
    "A list ready to paste into the YouTube video description",
  "reports.moments.chapters.markMore":
    "You can mark more moments in the replay above.",
  "reports.moments.chapters.opening": "Start",
  "reports.moments.chapters.tooFew":
    "YouTube only shows chapters when there are at least 3, each 10s or longer — these moments fall short.",
  "reports.moments.csv.action": "Download spreadsheet (CSV)",
  "reports.moments.csv.hint":
    "One row per moment, with its time, type and description",
  "reports.moments.edl.action": "Download for your editor (EDL)",
  "reports.moments.edl.filter": "Edit decision list (EDL)",
  "reports.moments.edl.hint":
    "Turns the moments into markers in a video editor such as DaVinci Resolve",
  "reports.moments.export.base.files":
    "In the export, times count from the start of the recording, with its {n} files back to back.",
  "reports.moments.export.base.live":
    "This stream has no recording, so the export counts times from when it went live — to find them in the platform's VOD.",
  "reports.moments.export.base.recording":
    "In the export, times count from the start of the recording, the way the video opens in your editor.",
  "reports.moments.export.highlights.one": "1 highlight",
  "reports.moments.export.highlights.other": "{count} highlights",
  "reports.moments.export.markers.one": "1 marker",
  "reports.moments.export.markers.other": "{count} markers",
  "reports.moments.export.outside.one":
    "1 moment fell outside the recording and is left out of the export.",
  "reports.moments.export.outside.other":
    "{count} moments fell outside the recording and are left out of the export.",
  "reports.moments.export.title": "Export moments",
  "reports.moments.kind.alert": "alert",
  "reports.moments.kind.chat": "chat",
  "reports.moments.kind.marker": "marker",
  "reports.moments.kind.raid": "raid",
  "reports.moments.kind.viewers": "viewers",
  "reports.moments.saveError": "Couldn't save the moments: {err}",
  "reports.moments.saved": "Saved the moments.",
  "reports.obs.series": "Render lag",
  "reports.obs.title": "OBS — delay building each frame (ms)",
  "reports.perTarget.avgBitrate": "~{mbps} Mbps avg",
  "reports.perTarget.dropped": "{n} dropped frames",
  "reports.perTarget.reconnects": "{n} reconnects",
  "reports.perTarget.title": "How each platform held up",
  "reports.recap.copied":
    "Copied the image — paste it in Discord, X or wherever you post 📋",
  "reports.recap.copy": "Copy image",
  "reports.recap.download": "Download PNG",
  "reports.recap.duration": "{duration} on air",
  "reports.recap.error.canvas": "Couldn't draw the recap on this machine.",
  "reports.recap.error.copy": "Couldn't copy it — use Download PNG instead",
  "reports.recap.error.download": "Couldn't download the recap: {err}",
  "reports.recap.error.draw": "Couldn't draw the recap: {err}",
  "reports.recap.footer": "streamed with Corneta — multistream in one app",
  "reports.recap.modal.close": "Close recap",
  "reports.recap.modal.description":
    "A vertical preview of the stream, ready to copy or download.",
  "reports.recap.modal.format": "PNG · {width} × {height}",
  "reports.recap.modal.heading": "Recap to post",
  "reports.recap.modal.hint": "Review the whole image before sharing it.",
  "reports.recap.modal.name": "Stream recap",
  "reports.recap.modal.ready": "Everything fits in the preview",
  "reports.recap.png": "Image (PNG)",
  "reports.recap.previewAria": "Stream recap preview",
  "reports.recap.saved": "Saved the image.",
  "reports.recap.stat.avg": "average",
  "reports.recap.stat.bits": "bits",
  "reports.recap.stat.messages": "messages",
  "reports.recap.stat.newFollowers": "new followers",
  "reports.recap.stat.onAir": "time on air",
  "reports.recap.stat.peakViewers": "peak viewers",
  "reports.recap.stat.raids": "raids",
  "reports.recap.stat.subs": "subs",
  "reports.recap.title": "Stream · {date}",
  "reports.row.chat.title": "Chat messages",
  "reports.row.clean": "clean",
  "reports.row.clean.title": "Clean stream",
  "reports.row.hasVideo": "recorded",
  "reports.row.hasVideo.title":
    "This stream has a recording — you can watch it alongside the charts",
  "reports.row.onAir": "{dur} on air",
  "reports.row.peakViewers.title": "Peak viewers",
  "reports.row.problems.one": "1 rough patch",
  "reports.row.problems.other": "{count} rough patches",
  "reports.row.problems.title": "Rough patches — open the report to see them",
  "reports.split.byChannel": "By channel",
  "reports.split.total": "Total",
  "reports.stat.avg": "Average",
  "reports.stat.bits": "Bits",
  "reports.stat.followersNet": "Followers (net)",
  "reports.stat.maxCpu": "Max CPU",
  "reports.stat.messages": "Messages",
  "reports.stat.newFollowers": "New followers",
  "reports.stat.peakViewers": "Peak viewers",
  "reports.stat.raids": "Raids",
  "reports.stat.subs": "Subs",
  "reports.story.community.desc":
    "Chat, alerts, and channels show where the conversation picked up.",
  "reports.story.community.title": "The crowd joined the story",
  "reports.story.noEngagement":
    "I didn't record viewers, followers or chat for this stream.",
  "reports.story.portrait.detail.chat":
    "It was live for {duration}, with the conversation setting the pace.",
  "reports.story.portrait.detail.duration":
    "The broadcast went out to {channels}.",
  "reports.story.portrait.detail.viewers":
    "It was live for {duration}, with an average audience of {avg}.",
  "reports.story.portrait.detail.viewersChat":
    "It was live for {duration}, with an average audience of {avg} and {messages} chat messages.",
  "reports.story.portrait.title.chat.one": "1 message set the stream's pace",
  "reports.story.portrait.title.chat.other":
    "{messages} messages set the stream's pace",
  "reports.story.portrait.title.duration": "Live for {duration}",
  "reports.story.portrait.title.viewers.one":
    "1 viewer at the stream's biggest moment",
  "reports.story.portrait.title.viewers.other":
    "{peak} viewers at the stream's biggest moment",
  "reports.story.replay.desc":
    "Click a moment or a point on the chart and the video jumps there.",
  "reports.story.replay.deletedBody":
    "The report is still here — only the video is gone.",
  "reports.story.replay.deletedTitle": "You deleted this stream's recording",
  "reports.story.replay.emptyBody":
    "I started recording, but the file came out empty. The rest of the report is right below.",
  "reports.story.replay.emptyDesc":
    "The recording came out empty — the report goes on without the video.",
  "reports.story.replay.emptyTitle": "The recording never got started",
  "reports.story.replay.missingBody":
    "Recording starts off. Turn it on under Settings → General → Record the stream and your next stream shows up here to rewatch. Meanwhile, viewers, highlights and chat are still right below.",
  "reports.story.replay.missingDesc":
    "There is no video this time, so the story continues through the signals the stream left behind.",
  "reports.story.replay.missingTitle": "This stream was not recorded",
  "reports.story.replay.title": "Watch the stream again",
  "reports.story.replay.turnOn": "Turn recording on",
  "reports.story.technical.clean": "All in order",
  "reports.story.technical.desc":
    "Signal health, machine load, possible causes, and the event log are kept here.",
  "reports.story.technical.review": "Has a technical note",
  "reports.story.technical.title": "Technical backstage",
  "reports.story.timeline.desc":
    "The viewer curve and standout moments show where the broadcast changed pace.",
  "reports.story.timeline.title": "How the stream unfolded",
  "reports.story.verdict": "In one sentence",
  "reports.technical.incidents.desc":
    "Corneta matches what fell behind with what was under pressure at that moment. Open only what you want to investigate.",
  "reports.technical.incidents.confidence.high": "Likely cause",
  "reports.technical.incidents.confidence.low": "A clue, not confirmed yet",
  "reports.technical.incidents.confidence.medium": "Possible cause",
  "reports.technical.incidents.distribution":
    "Distribution of {count} occurrences across the stream",
  "reports.technical.incidents.groups":
    "Grouped by cause · total points: {count}",
  "reports.technical.incidents.impact": "Impact",
  "reports.technical.incidents.impact.allTargets": "every platform",
  "reports.technical.incidents.impact.from": "from {time}",
  "reports.technical.incidents.confirm": "How to confirm",
  "reports.technical.incidents.individual": "Individual occurrences",
  "reports.technical.incidents.longest": "Longest stretches",
  "reports.technical.incidents.next": "For your next stream",
  "reports.technical.pagination": "Technical details pages",
  "reports.technical.pagePrevious": "Previous",
  "reports.technical.pageNext": "Next",
  "reports.technical.pageCount": "{page} of {pages}",
  "reports.technical.incidents.occurrences.one": "1 stretch",
  "reports.technical.incidents.occurrences.other": "{count} stretches",
  "reports.technical.incidents.signalsMore": "{count} more pieces of evidence",
  "reports.technical.incidents.title": "Technical points, grouped",
  "reports.technical.incidents.total": "{duration} combined",
  "reports.technical.incidents.why": "Why I think this",
  "reports.technical.showAll": "Show all ({count})",
  "reports.technical.showLess": "Show less",
  "reports.technical.tabs.events": "Log",
  "reports.technical.tabs.label": "Choose a technical detail",
  "reports.technical.tabs.machine": "Machine",
  "reports.technical.tabs.obs": "OBS",
  "reports.technical.tabs.platforms": "Platforms",
  "reports.technical.tabs.signal": "Broadcast",
  "reports.trends.chart.aria":
    "Average and peak audience trend across recent streams",
  "reports.trends.chart.avg": "Average viewers",
  "reports.trends.chart.heading": "Audience stream by stream",
  "reports.trends.chart.hint":
    "Click a point (or use arrow keys and Enter) to open that stream",
  "reports.trends.chart.peak": "Peak",
  "reports.trends.loadingMore": "loading history…",
  "reports.trends.stat.airtime": "Time on air",
  "reports.trends.stat.avgDuration": "{avg} average per stream",
  "reports.trends.stat.avgViewers": "Average audience",
  "reports.trends.stat.bestPeak": "Highest peak",
  "reports.trends.stat.cadence": "{avg} avg · ~{rate} streams/wk",
  "reports.trends.stat.chat": "Chat",
  "reports.trends.stat.chatRate": "{rate}/min",
  "reports.trends.stat.chatTotal.one": "1 message",
  "reports.trends.stat.chatTotal.other": "{count} messages",
  "reports.trends.stat.deltaHint":
    "Compared against the immediately preceding window of streams with audience readings",
  "reports.trends.stat.markers.one": "1 marked moment",
  "reports.trends.stat.markers.other": "{count} marked moments",
  "reports.trends.stat.markersOnly.one": "1 moment",
  "reports.trends.stat.markersOnly.other": "{count} moments",
  "reports.trends.stat.measuredAll": "Across all {n} streams in this window",
  "reports.trends.stat.measuredShare":
    "Across {measured} of {total} streams with audience readings",
  "reports.trends.stat.noAudience": "No audience readings in this window",
  "reports.trends.stat.noChat": "No chat messages recorded in this window",
  "reports.trends.subtitle.one": "Summary of 1 recent stream",
  "reports.trends.subtitle.other": "Summary of the last {count} streams",
  "reports.trends.title": "Your pace across recent streams",
  "reports.trends.window.all": "All",
  "reports.trends.window.label": "Stream window",
  "reports.trends.window.last": "Last {n}",
  "reports.viewers.peak": "Peak",
  "reports.viewers.raidsLegend": "● raids",
  "reports.viewers.series": "Watching",
  "reports.viewers.startEnd": "Started with {start} → ended with {end}",
  "reports.viewers.title": "Live viewers (how many stuck around)",
  "reports.windows.note":
    "Copy the time of a rough patch and find it in the VOD.",
  "reports.windows.title": "Technical points to review",
  "reports.clips.timeline.label": "Cut map across recording ({dur})",
  "reports.clips.timeline.merged": "Merged moments",
  "reports.clips.timeline.single": "Single clip",
  "reports.list.deltaHint": "Average viewers compared with your recent streams",
  "reports.list.moments.one": "1 moment",
  "reports.list.moments.other": "{count} moments",
  "reports.list.search": "Search by channel, date or mode",
  "reports.list.noMatches": "No matching streams",
};
