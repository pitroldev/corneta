// Desktop English dictionary. Follow docs/VOICE-AND-TONE.md; preserve placeholders, rich markup, units, and provider labels.
import type { Dict } from "./pt";

export const en: Dict = {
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
  "analysis.highlight.chatSpike": "Chat blew up ({rate}/min)",
  "analysis.highlight.raid": "Raid from {user} (+{n})",
  "analysis.highlight.subgift": "{user} gifted {n} subs",
  "analysis.highlight.superchat": "Big Super Chat from {user}",
  "analysis.highlight.viewerJump": "+{delta} people showed up at once",
  "analysis.parse.alert.userFallback": "someone",
  "analysis.parse.marker.labelFallback": "Marker",
  "analysis.recap.bestMoment": "Best moment",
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
  // Preserve the leading space: this optional fragment follows another sentence.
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
  // patch stands alone; stretch takes a qualifier. Preserve both placeholder families.
  "analysis.verdict.patch.one": "rough patch",
  "analysis.verdict.patch.other": "rough patches",
  "analysis.verdict.stretch.one": "stretch",
  "analysis.verdict.stretch.other": "stretches",

  // This copy appears on air to viewers, not only in the app.
  "brb.slate.subtitle": "back in a sec — hang tight 📣",
  "brb.slate.title": "BE RIGHT BACK",

  "chat.account.brokerError":
    "Corneta's official sign-in is down: {error}. You can sign in with your own credentials under advanced options.",
  "chat.account.byok.hide": "hide advanced options",
  "chat.account.byok.show": "use my own credentials",
  "chat.account.desktopOnly": "Only in the installed app.",
  "chat.account.footer":
    "Without signing in, Corneta reads the chat but can't send messages or time anyone out.",
  "chat.account.kick.forgot.toast": "Deleted your Kick credentials",
  "chat.account.kick.official.toast": "Kick's official sign-in is back on",
  "chat.account.kick.ownCreds.toast": "Using your own Kick credentials 🔒",
  "chat.account.needChannel":
    "Add a **Twitch**, **YouTube** or **Kick** channel in the Channels tab to sign in.",
  "chat.account.privacy.link": "Privacy policy",
  "chat.account.privacy.text":
    "Corneta uses your account only for what's in the {link}. You can disconnect whenever you want.",
  "chat.account.youtube.forgot.toast": "Deleted your YouTube credentials",
  "chat.account.youtube.official.toast":
    "YouTube's official sign-in is back on",
  "chat.account.youtube.ownCreds.toast":
    "Using your own YouTube credentials 🔒",
  "chat.action.configure": "Set up",
  "chat.action.connect": "Connect",
  "chat.action.connect.needChannel": "Add a channel first",
  "chat.action.disconnect": "Disconnect",
  "chat.action.popout": "Pop out",
  "chat.action.popout.title":
    "A little chat window that sits on top of everything.",
  "chat.action.reconnect": "Reconnect",
  "chat.action.reconnect.title": "Reconnects the sources that dropped.",
  "chat.alerts.button": "Alerts",
  "chat.alerts.button.count": "Alerts ({n})",
  "chat.alerts.clear.confirmLabel": "Clear?",
  "chat.alerts.clear.confirmTitle": "Click again to confirm",
  "chat.alerts.clear.title": "Clear alerts",
  "chat.alerts.newPulse": "New alert just came in!",
  "chat.alerts.sourceDown":
    "{source} dropped — check the token under Set up → Alert sources",
  "chat.alertsrc.add": "Add source",
  "chat.alertsrc.collapse": "Collapse source",
  "chat.alertsrc.empty":
    "No alert sources yet. Add **Streamlabs** or **StreamElements** to see donations.",
  "chat.alertsrc.expand": "Expand source",
  "chat.alertsrc.hint.streamelements":
    'StreamElements → your profile → Channels → "Show secrets" → JWT Token. ⚠️ It expires every ~2 weeks — just paste a new one.',
  "chat.alertsrc.hint.streamlabs":
    'Streamlabs → Account Settings → API Settings → "Your Socket API Token". Picks up donations, follows, subs and bits.',
  "chat.alertsrc.lede":
    "Paste your **Streamlabs** or **StreamElements** token — donations land in the Alerts feed.",
  "chat.alertsrc.noToken": "no token",
  "chat.alertsrc.remove": "Remove source",
  "chat.alertsrc.replace": "Replace",
  "chat.alertsrc.section": "Alert sources",
  "chat.alertsrc.status.dropped": "dropped",
  "chat.alertsrc.status.error": "error",
  "chat.alertsrc.status.invalidToken": "invalid token",
  "chat.alertsrc.status.live": "live",
  "chat.alertsrc.tokenSaved": "token saved",
  "chat.alertsrc.tokenStored.chip": "Token in your system credential vault",
  "chat.alertsrc.tokenStored.toast":
    "Saved your token in your system credential vault 🔒",
  "chat.autoconnect.hint": "So you don't have to click Connect every stream.",
  "chat.autoconnect.label": "Connect the chat for me when I go live",
  "chat.byok.forget": "forget my credentials",
  "chat.byok.officialDown":
    "(the official one didn't answer last time I checked — your credentials stay saved either way)",
  "chat.byok.useOfficial": "Go back to Corneta's official sign-in",
  "chat.byok.useSaved": "Use the credentials I already saved",
  "chat.channels.add": "Add channel",
  "chat.channels.empty":
    "No channels yet. Add one from **Twitch**, **Kick**, **YouTube** or **Cinefy (experimental)** — you can add more than one from the same platform (two Twitch channels, say).",
  "chat.channels.fromAccounts": "From your connected accounts",
  "chat.channels.fromAccounts.add": "Add its chat",
  "chat.channels.section": "Channels",
  "chat.channels.which": "Which one?",
  "chat.clear": "Clear",
  "chat.clear.confirm": "Clear for real?",
  "chat.common.cancel": "Cancel",
  "chat.common.copied": "Copied",
  "chat.common.copy": "Copy",
  "chat.common.paste": "Paste",
  "chat.common.removeConfirm": "Remove for real?",
  "chat.common.save": "Save",
  "chat.common.test": "Test",
  "chat.common.testing": "Testing…",
  "chat.config.tab.account": "Account",
  "chat.config.tab.alerts": "Alerts",
  "chat.config.tab.channels": "Channels",
  "chat.config.tab.display": "Display",
  "chat.config.tab.overlays": "Overlays",
  "chat.config.title": "Set up the chat",
  "chat.display.alertFontSize": "Alert font size",
  "chat.display.badges": "Badges",
  "chat.display.badges.hint": "sub/mod/VIP badges",
  "chat.display.chatFontSize": "Chat font size",
  "chat.display.emotes": "Emotes",
  "chat.display.emotes.hint": "pictures instead of :code:",
  "chat.display.platform": "Platform",
  "chat.display.platform.hint": "which platform it came from",
  "chat.display.section": "What to show in the feed",
  "chat.display.source": "Channel",
  "chat.display.source.hint": "handy with 2+ channels on the same platform",
  "chat.display.timestamps": "Time",
  "chat.display.timestamps.hint": "when the message came in",
  "chat.display.viewers": "Who's watching",
  "chat.display.viewers.hint": "viewer count",
  "chat.error.connect": "Couldn't connect the chat — check your channels.",
  "chat.alerts.empty":
    "Subs, gifts, bits, raids and super chats from every platform show up here.",
  "chat.alerts.detail.bits": "{n} bits",
  "chat.alerts.detail.months.one": "1 month",
  "chat.alerts.detail.months.other": "{count} months",
  "chat.alerts.detail.raidViewers": "{n} viewers",
  "chat.alerts.detail.subs.one": "1 sub",
  "chat.alerts.detail.subs.other": "{count} subs",
  "chat.alerts.detail.jewels": "{n} Jewels",
  "chat.alerts.detail.kicks": "{n} KICKs",
  "chat.alerts.detail.streak.one": "1 stream in a row",
  "chat.alerts.detail.streak.other": "{count} streams in a row",
  "chat.alerts.verb.bits": "sent bits",
  "chat.alerts.verb.follow": "followed",
  "chat.alerts.verb.member": "became a member",
  "chat.alerts.verb.raid": "brought a raid",
  "chat.alerts.verb.resub": "resubscribed",
  "chat.alerts.verb.sub": "subscribed",
  "chat.alerts.verb.subgift": "gifted",
  "chat.alerts.verb.superchat": "sent a Super Chat",
  "chat.alerts.verb.tip": "tipped",
  "chat.alerts.verb.charity": "donated to charity",
  "chat.alerts.verb.gift": "sent a gift",
  "chat.alerts.verb.kicks": "sent KICKs",
  "chat.alerts.verb.milestone": "hit a milestone",
  "chat.alerts.verb.payforward": "paid the gift forward",
  "chat.alerts.verb.reward": "redeemed",
  "chat.alerts.verb.streak": "is on a watch streak",
  "chat.alerts.verb.upgrade": "kept their gifted sub",
  "chat.feed.accounts.connect": "Turn the chat on",
  "chat.feed.accounts.other": "Add another channel",
  "chat.feed.empty.disconnected.body":
    "Add a channel (Twitch, Kick, YouTube or experimental Cinefy) and click Connect to pull the chat in.",
  "chat.feed.empty.disconnected.title": "Chat's disconnected",
  "chat.feed.empty.filtered.body":
    "You turned every platform off. Flip one back on up there to see the chat again.",
  "chat.feed.empty.filtered.title": "The filter hid everything",
  "chat.feed.empty.waiting.body":
    "The moment anyone says something, it shows up here.",
  "chat.feed.empty.waiting.title": "Waiting on messages…",
  "chat.feed.deleted.body": "message deleted",
  "chat.feed.deleted.stamp": "deleted",
  "chat.feed.follow": "Follow chat",
  "chat.feed.highlight.announcement": "Announcement",
  "chat.feed.highlight.celebration": "Celebration",
  "chat.feed.highlight.effect": "Message effect",
  "chat.feed.highlight.error": "Platform notice",
  "chat.feed.highlight.first": "First message",
  "chat.feed.highlight.highlighted": "Highlighted message",
  "chat.feed.highlight.paid": "Paid message",
  "chat.feed.highlight.pinned": "Pinned",
  "chat.feed.highlight.redeemed": "Channel points",
  "chat.feed.highlight.returning": "Returning chatter",
  "chat.feed.hint.accounts":
    "You're already signed in to these accounts. I pull their chats and merge them here.",
  "chat.feed.openLink": "Open in the browser: {url}",
  "chat.feed.reply": "replying to {author}",
  "chat.feed.shared": "From shared chat",
  "chat.modes.emoteOnly": "Emote-only",
  "chat.modes.followersOnly": "Followers-only",
  "chat.modes.followersOnlyFor": "Followers for {n} min",
  "chat.modes.membersOnly": "Members-only",
  "chat.modes.slow": "Slow mode: {n}s",
  "chat.modes.subsOnly": "Subscribers-only",
  "chat.modes.uniqueChat": "Unique chat",
  "chat.pin.label": "Pinned",
  "chat.poll.ended": "closed",
  "chat.poll.poll": "Poll",
  "chat.poll.prediction": "Prediction",
  "chat.poll.votes.one": "1 vote",
  "chat.poll.votes.other": "{count} votes",
  "chat.feed.hint.ready": "Until you connect, Corneta isn't reading your chat.",
  "chat.feed.hint.setup":
    "Add a channel (Twitch, Kick, YouTube or experimental Cinefy) and click Connect.",
  "chat.header.subtitle":
    "Twitch, Kick, YouTube and experimental Cinefy in the same feed — up to two Twitch channels.",
  "chat.header.title": "Unified chat",
  "chat.highlight.action.clear": "Remove highlighted message from OBS",
  "chat.highlight.action.show": "Show message on OBS screen",
  "chat.highlight.bar.clear": "Remove",
  "chat.highlight.bar.label": "On OBS screen: {author}",
  "chat.kick.creds.openDeveloper": "open Developer",
  "chat.kick.creds.redirect":
    "Use the redirect **http://localhost:7395/callback**. The secret only ever goes into your system credential vault.",
  "chat.kick.creds.saved.toast":
    "Saved your Kick credentials in your system credential vault 🔒",
  "chat.login.prompt": "Sign in to your account to **send** and **moderate**",
  "chat.login.prompt.cta": "Set up →",
  "chat.loginrow.browser.note":
    "I opened the authorization page in your browser — just confirm.",
  "chat.loginrow.browser.openAgain": "Open it again",
  "chat.loginrow.device.note":
    "I already copied the code and opened Google's page for you — just paste it and authorize.",
  "chat.loginrow.device.openPage": "Open the page",
  "chat.loginrow.device.step1": "Copy the code",
  "chat.loginrow.device.step2": "Paste it on the page I opened",
  "chat.loginrow.device.step3":
    "Authorize it and that's it — Corneta signs in on its own.",
  "chat.loginrow.device.title":
    "One step to go — authorize it in your browser:",
  "chat.loginrow.device.waitingParens": "(waiting…)",
  "chat.loginrow.signedIn": "signed in",
  "chat.loginrow.signedInAs": "signed in as @{login}",
  "chat.loginrow.missingScopes":
    "This login predates the new permissions. Reconnect to turn on follower alerts and fetching the key from your account.",
  "chat.loginrow.reconnect": "Reconnect",
  "chat.loginrow.signin": "Sign in",
  "chat.loginrow.signout": "Sign out",
  "chat.loginrow.signout.unconfirmed":
    "Signed out of {label} on this PC. Couldn't confirm remote revocation — you can also remove Corneta in your account's connected apps.",
  "chat.loginrow.unavailable": "not available in this build",
  "chat.loginrow.waiting": "waiting…",
  "chat.mod.action.ban": "Ban",
  "chat.mod.action.delete": "Delete",
  "chat.mod.action.timeout": "Time out 10 min",
  "chat.mod.banned": "Banned them",
  "chat.mod.deleted": "Deleted that message",
  "chat.mod.kickReconnect":
    "To time out and ban on Kick, Corneta needs one more permission.",
  "chat.mod.timeout": "Timed them out",
  "chat.overlay.addToObs": "Add to OBS",
  "chat.overlay.added.toast": "Added the {block} overlay to OBS",
  "chat.overlay.aria.alertPosition": "Alert overlay position",
  "chat.overlay.aria.alertSize": "Alert overlay size",
  "chat.overlay.aria.badges": "Badges",
  "chat.overlay.aria.chatPosition": "Chat overlay position",
  "chat.overlay.aria.fade": "Fade out after",
  "chat.overlay.aria.hideCommands": "Hide commands",
  "chat.overlay.aria.highlightDuration": "Highlight time on screen",
  "chat.overlay.aria.highlightPosition": "Message highlight position",
  "chat.overlay.aria.highlightTheme": "Message highlight theme",
  "chat.overlay.aria.maxMessages": "Maximum messages",
  "chat.overlay.block.alerts": "Alerts",
  "chat.overlay.block.chat": "Chat",
  "chat.overlay.block.highlight": "Message highlight",
  "chat.overlay.chatPos.bottom": "Bottom (scrolls up)",
  "chat.overlay.chatPos.top": "Top (scrolls down)",
  "chat.overlay.fetchError":
    "Overlay's on, but I couldn't fetch the URLs — try again.",
  "chat.overlay.highlightDur.15": "15 seconds",
  "chat.overlay.highlightDur.30": "30 seconds",
  "chat.overlay.highlightDur.60": "60 seconds",
  "chat.overlay.highlightDur.manual": "Manual (until you clear it)",
  "chat.overlay.highlightTheme.dark": "Dark",
  "chat.overlay.highlightTheme.light": "Light",
  "chat.overlay.lede":
    "A local server that puts your **alerts**, **chat** (emotes and all), and **message highlight** into OBS. Add the URL as a **Browser Source** — just once.",
  "chat.overlay.opt.badges": "Badges (mod/sub)",
  "chat.overlay.opt.duration": "Time on screen",
  "chat.overlay.opt.fade": "Fade out after (0 = never)",
  "chat.overlay.opt.follows": "Show followers",
  "chat.overlay.opt.fontSize": "Font size",
  "chat.overlay.opt.hideCommands": "Hide commands (!)",
  "chat.overlay.opt.maxMessages": "Max messages",
  "chat.overlay.opt.platformIcon": "Platform icon",
  "chat.overlay.opt.position": "Position",
  "chat.overlay.opt.size": "Size",
  "chat.overlay.opt.sound": "Sound when it pops up",
  "chat.overlay.opt.theme": "Card theme",
  "chat.overlay.pos.bottom": "Bottom",
  "chat.overlay.pos.bottomLeft": "Bottom left",
  "chat.overlay.pos.bottomRight": "Bottom right",
  "chat.overlay.pos.center": "Center",
  "chat.overlay.pos.top": "Top",
  "chat.overlay.pos.topLeft": "Top left",
  "chat.overlay.pos.topRight": "Top right",
  "chat.overlay.reAddNote":
    "Changed an option? Hit **Add to OBS** again (or update the source URL over there).",
  "chat.overlay.reopenTab": "Overlay's on — reopen this tab to see the URLs.",
  "chat.overlay.scale.lg": "Large",
  "chat.overlay.scale.md": "Medium",
  "chat.overlay.scale.sm": "Small",
  "chat.overlay.section": "Overlays for OBS",
  "chat.overlay.source.highlight": "Corneta · Highlight",
  "chat.overlay.starting": "Turning the overlay on…",
  "chat.overlay.test.alerts": "Sent a test alert — check OBS 📣",
  "chat.overlay.test.chat": "Sent a test message — check OBS",
  "chat.overlay.test.highlight": "Sent a test highlight — check OBS",
  "chat.popout.alertFont": "Alert font",
  "chat.popout.alertsFirst": "Alerts before the chat",
  "chat.popout.bothLayout.arrangement": "Arrangement",
  "chat.popout.bothLayout.auto": "Auto",
  "chat.popout.bothLayout.col": "Stacked",
  "chat.popout.bothLayout.row": "Side by side",
  "chat.popout.bothLayout.section": "“Both” layout",
  "chat.popout.chatFont": "Chat font",
  "chat.popout.clear.chat": "Clear chat",
  "chat.popout.displaySettings": "Display settings",
  "chat.popout.divider": "Resize chat and alerts",
  "chat.popout.feed.hint.ready": "Click Connect to pull the chat in.",
  "chat.popout.feed.hint.setup":
    "Set up your channels in the main Corneta window, then connect from here.",
  "chat.popout.needSetup": "Set up your channels in the main Corneta window",
  "chat.popout.openMain": "Open Corneta",
  "chat.popout.tab.alerts": "Alerts",
  "chat.popout.tab.alerts.count": "Alerts {n}",
  "chat.popout.tab.both": "Both",
  "chat.popout.tab.chat": "Chat",
  "chat.popout.win.close": "Close",
  "chat.popout.win.maximize": "Maximize",
  "chat.popout.win.minimize": "Minimize",
  "chat.popout.win.restore": "Restore",
  "chat.popout.windowTitle": "Corneta chat",
  "chat.reply.action": "Reply",
  "chat.reply.cancel": "Cancel reply",
  "chat.reply.to": "Replying to {author} on {source}",
  "chat.send.button": "Send",
  "chat.send.placeholder": "Say something",
  "chat.send.status.connect": "{label}: connect chat to sign in",
  "chat.send.status.invalidToken": "{label}: send token isn't valid",
  "chat.send.status.reconnect": "{label}: reconnect chat to sign in",
  "chat.send.status.signIn": "{label}: sign in to {platform}",
  "chat.send.status.signedIn": "{platform} signed in",
  "chat.send.target.aria": "Which platform to send to",
  "chat.send.target.all": "All",
  "chat.source.collapse": "Collapse channel",
  "chat.source.expand": "Expand channel",
  "chat.source.hint.kick":
    "The name in the link: kick.com/YOURNAME. Kick sometimes blocks reading the chat and it won't connect.",
  "chat.source.hint.cinefy":
    "The name in the Cinefy link. Read-only chat and audience for streams hosted on Cinefy. Embedded players from other platforms are excluded from the total. The integration relies on undocumented endpoints that may change without notice.",
  "audience.details": "Audience by channel",
  "audience.partial": "Partial total: includes only available audience counts.",
  "audience.external": "another platform",
  "audience.embeddedCount":
    "Embedded player ({platform}): {n} viewers; excluded from the total.",
  "audience.live": "Live",
  "audience.offline": "Offline",
  "audience.unavailable":
    "Audience unavailable — checking again automatically.",
  "audience.embedded":
    "Stream embedded from {platform}; audience excluded from the total.",
  "audience.embedded.unknown":
    "Stream from another platform; audience excluded from the total.",
  "audience.startedAt": "Reported start: {date}, {time}",
  "components.connect.cancel": "Cancel",
  "components.connect.fetching": "Getting the key…",
  "components.connect.login": "Sign in with {platform}",
  "components.connect.pasteInstead": "or paste the key",
  "components.connect.pastePlaceholder": "Paste the key",
  "components.connect.turningOnAuto": "Turning on automatic YouTube…",
  "components.connect.waitBrowser":
    "I opened the sign-in in your browser — authorize it and come back here.",
  "components.connect.waitCode":
    "Paste this code on the page I opened and authorize:",
  "components.connect.waiting": "Waiting for sign-in…",
  "components.connect.whereKey": "Where do I find the key?",
  "components.connect.youtubeReady":
    "Automatic YouTube is on: I create the broadcast when you hit GO LIVE.",
  "components.drawer.close": "Close",
  "components.encoder.byHand.body":
    "I can't set it up or press play in it. You paste two fields once and start the stream from there.",
  "components.encoder.byHand.detected":
    "I found Streamlabs on this PC, so I picked it for you.",
  "components.encoder.byHand.other.done": "App pointed by hand",
  "components.encoder.byHand.other.title": "Point your app at Corneta",
  "components.encoder.byHand.streamlabs.done": "Streamlabs pointed by hand",
  "components.encoder.byHand.streamlabs.title": "Point Streamlabs at Corneta",
  "components.encoder.label": "Streaming app",
  "components.encoder.obs.name": "OBS Studio",
  "components.encoder.obs.sub": "I set it up and press play",
  "components.encoder.other.inSentence": "your app",
  "components.encoder.other.label": "App",
  "components.encoder.other.name": "Another app",
  "components.encoder.other.sub": "XSplit, vMix and others",
  "components.encoder.streamlabs.name": "Streamlabs",
  "components.encoder.streamlabs.sub": "you paste two fields",
  "components.obsLights.menu.edit": "Edit",
  "components.obsLights.menu.enable": "Enable WebSocket server",
  "components.obsLights.menu.file": "File",
  "components.obsLights.menu.tools": "Tools",
  "components.obsLights.menu.view": "View",
  "components.obsLights.menu.websocket": "WebSocket Server Settings",
  "components.obsLights.menu.wizard": "Auto-Configuration Wizard",
  "components.obsLights.open.checking": "Looking for OBS on this PC…",
  "components.obsLights.open.closed.body":
    "Open it and I'll take it from there.",
  "components.obsLights.open.closed.cta": "Open OBS",
  "components.obsLights.open.closed.title": "OBS is closed",
  "components.obsLights.open.failed":
    "I couldn't open OBS. Open it from the Start menu.",
  "components.obsLights.open.missing.body":
    "Corneta gets its picture from OBS. Install it and come back: I'll notice on my own.",
  "components.obsLights.open.missing.cta": "Download OBS",
  "components.obsLights.open.missing.title": "I couldn't find OBS on this PC",
  "components.obsLights.open.ok": "OBS is open",
  "components.obsLights.pointed.again": "Set up again",
  "components.obsLights.pointed.title": "Stream pointed at Corneta",
  "components.obsLights.pointed.todo.body":
    "I change three fields in OBS (service, server and key) and check the video.",
  "components.obsLights.pointed.todo.title":
    "The stream isn't pointed here yet",
  "components.obsLights.pointed.waiting.body":
    "I point it and check the video.",
  "components.obsLights.remote.checking.body": "Checking…",
  "components.obsLights.remote.off.body":
    "It's how I point the stream here and press play when you go live. OBS calls it WebSocket and ships with it off.",
  "components.obsLights.remote.off.steps":
    "In OBS: **Tools → WebSocket Server Settings** and tick **Enable WebSocket server**. This light turns on by itself.",
  "components.obsLights.remote.off.title": "OBS's remote control is off",
  "components.obsLights.remote.ok": "Remote control is on",
  "components.obsLights.remote.password.title":
    "OBS asked for a password I couldn't read",
  "components.obsLights.remote.retry.body":
    "It may still be starting. If this goes on, a firewall may be blocking port {port}.",
  "components.obsLights.remote.retry.title": "OBS hasn't answered yet",
  "components.obsLights.remote.waiting.body":
    "I'll check as soon as OBS opens.",
  "components.obsLights.remote.waiting.title": "OBS remote control",
  "components.obsSetup.connecting.body":
    "Connecting through OBS's WebSocket and pointing its stream here.",
  "components.obsSetup.connecting.title": "Looking for OBS…",
  "components.obsSetup.cta": "Set up OBS for me",
  "components.obsSetup.ok.connected": "Connected to OBS",
  "components.obsSetup.ok.pointed": "Pointed the OBS stream at Corneta",
  "components.obsSetup.ok.video": "OBS video: {video}",
  "components.obsSetup.ok.videoChecking": "Checking the OBS video…",
  "components.rehearsal.again": "Rehearse again",
  "components.rehearsal.cause.dialog": "OBS opened a prompt on its own window",
  "components.rehearsal.cause.dialog.body":
    "Look at the OBS window and confirm what it asks. If it didn't start, click Start Streaming.",
  "components.rehearsal.cause.elsewhere": "OBS is streaming somewhere else",
  "components.rehearsal.cause.elsewhere.body":
    "Its stream may no longer be pointed at Corneta.",
  "components.rehearsal.cause.elsewhere.cta": "Check OBS",
  "components.rehearsal.frame.alt":
    "Picture that arrived from OBS during the rehearsal",
  "components.rehearsal.intro.platforms":
    "Platforms with a test mode or a private broadcast really receive it, and nobody sees it.",
  "components.rehearsal.intro.rest":
    "The others wait for your first live, and I tell you which ones.",
  "components.rehearsal.intro.signal":
    "I press play in OBS and check that picture and sound reach Corneta.",
  "components.rehearsal.intro.signal.byHand":
    "You start the stream in {app}, and I check that picture and sound reach Corneta.",
  "components.rehearsal.privateVideo":
    "A private video of this rehearsal stays on your YouTube. You can delete it in YouTube Studio.",
  "components.rehearsal.running": "Rehearsal running · about {seconds} s left",
  "components.rehearsal.signal.kbps": "Arriving at about {kbps} kbps.",
  "components.rehearsal.signal.missing": "The picture from OBS didn't arrive",
  "components.rehearsal.signal.ok": "Picture and sound arriving from OBS",
  "components.rehearsal.signal.pressPlay": "Press play in OBS",
  "components.rehearsal.signal.pressPlay.body":
    "I couldn't press it for you. Click Start Streaming in OBS and I'll take it from there.",
  "components.rehearsal.signal.pressPlay.byHand": "Start the stream in {app}",
  "components.rehearsal.signal.pressPlay.byHand.body":
    "Press its go-live button and I'll take it from there.",
  "components.rehearsal.signal.silent":
    "The picture arrived, but without sound",
  "components.rehearsal.signal.waiting":
    "I pressed play in OBS. Waiting for the picture…",
  "components.rehearsal.start": "Start the rehearsal",
  "components.rehearsal.startFailed": "Couldn't start the rehearsal: {erro}",
  "components.rehearsal.starting": "Starting Corneta's server…",
  "components.rehearsal.stop": "Stop the rehearsal",
  "components.rehearsal.target.failed": "It didn't receive the stream.",
  "components.rehearsal.target.pending": "Testing…",
  "components.rehearsal.target.receivedPrivate":
    "Received it on a private broadcast.",
  "components.rehearsal.target.receivedTest":
    "Received it in test mode. It doesn't show on the channel.",
  "components.rehearsal.target.refused": "It refused the key or the account.",
  "components.rehearsal.target.skipped":
    "It has no test mode. It waits for your first live.",
  "components.rehearsal.target.skippedNoKey":
    "No stream key yet. Connect the account or paste the key to include it.",
  "components.rehearsal.target.warned": "Received it, but warned: {issue}.",
  "components.rehearsal.target.warned.fix":
    "During the live, the Fix it now button solves it in one click.",
  "components.rehearsal.verdict.cancelled.lead":
    "I stopped everything and nothing went on air.",
  "components.rehearsal.verdict.cancelled.title": "Rehearsal stopped",
  "components.rehearsal.verdict.failed.lead":
    "The picture from OBS reached Corneta, but a platform didn't accept it. Nobody saw anything.",
  "components.rehearsal.verdict.failed.title":
    "Almost. One platform didn't receive it.",
  "components.rehearsal.verdict.noSignal.lead":
    "I waited 15 seconds for the picture. No platform was called: nothing went on air.",
  "components.rehearsal.verdict.noSignal.title":
    "Almost. The picture from OBS didn't arrive.",
  "components.rehearsal.verdict.notes.lead":
    "The rehearsal took your picture to the platforms. There's one note below.",
  "components.rehearsal.verdict.notes.title": "Passed, with one note.",
  "components.rehearsal.verdict.passed.lead":
    "The rehearsal took your picture to the platforms, and nobody saw it.",
  "components.rehearsal.verdict.passed.title": "Passed. You can go live.",
  "components.rehearsal.verdict.local.title": "Local signal received",
  "components.rehearsal.verdict.local.lead":
    "Corneta checked your incoming stream. Delivery to your destinations still needs verification.",
  "components.setup.aria": "Corneta first-time setup",
  "components.setup.cta.back": "Back",
  "components.setup.cta.finish": "Go to the panel",
  "components.setup.cta.later": "Do it later",
  "components.setup.cta.next": "Continue",
  "components.setup.cta.rehearsal": "Continue to the rehearsal",
  "components.setup.cta.start": "Get started",
  "components.setup.deck.alerts.body":
    "Black screen, muted mic, a raid or someone mentioning you: one tap handles it.",
  "components.setup.deck.alerts.title": "Warnings that come with the fix",
  "components.setup.deck.asked":
    "The phone asked to join: check the code and click Allow.",
  "components.setup.deck.cta": "Turn on and pair now",
  "components.setup.deck.flow.allow": "Allow on the PC",
  "components.setup.deck.flow.code": "Check the code",
  "components.setup.deck.flow.scan": "Scan the QR",
  "components.setup.deck.keys.body":
    "Mark a moment, BE RIGHT BACK, mic, scene and hold to end.",
  "components.setup.deck.keys.title": "Big buttons, no alt-tab",
  "components.setup.deck.kicker": "Bonus · optional",
  "components.setup.deck.lead":
    "Mark moments, turn on BE RIGHT BACK and follow chat without alt-tabbing out of your game. No app, no account: the phone talks straight to the PC over your home Wi-Fi.",
  "components.setup.deck.notNow": "Not now",
  "components.setup.deck.note":
    "It stays off until you turn it on and only works on your home Wi-Fi. You can do it later in Settings → General → Deck mode.",
  "components.setup.deck.paired.body":
    "Once you go live, the buttons just work. Keep the phone on the same Wi-Fi as the PC.",
  "components.setup.deck.paired.more": "Pair another phone",
  "components.setup.deck.paired.title": "Paired with {name}!",
  "components.setup.deck.preview":
    "Preview of the phone deck, with buttons to mark a moment, BE RIGHT BACK, mic, scene and end the stream",
  "components.setup.deck.previewBrb": "BE RIGHT BACK on air",
  "components.setup.deck.previewMarked": "Moment marked 📍",
  "components.setup.deck.scan": "Point your phone's camera at the QR code",
  "components.setup.deck.starting": "Turning on deck mode…",
  "components.setup.deck.title": "Your phone becomes your stream panel",
  "components.setup.deck.watch.body":
    "Chat from every platform, viewers and bitrate, upright, sideways or on a tablet.",
  "components.setup.deck.watch.title": "Chat and health in your hand",
  "components.setup.obs.lead":
    "I check what's missing and fix what I can. You just watch the three lights.",
  "components.setup.obs.lead.byHand":
    "It's where your stream's picture comes from. Point it at Corneta once and you're set.",
  "components.setup.obs.title": "Now OBS",
  "components.setup.obs.title.other": "Now your app",
  "components.setup.obs.title.streamlabs": "Now Streamlabs",
  "components.setup.platforms.count.one": "{count} ready",
  "components.setup.platforms.count.other": "{count} ready",
  "components.setup.platforms.lead":
    "Sign in and Corneta fetches the stream key for you. No account handy? You can paste the key.",
  "components.setup.platforms.more":
    "TikTok, X or your own RTMP are in Platforms → Add.",
  "components.setup.platforms.needOne": "Connect at least one",
  "components.setup.platforms.notNow": "Don't use {platform}",
  "components.setup.platforms.ready": "Ready to stream.",
  "components.setup.platforms.readyAuto":
    "Automatic YouTube: I create the broadcast when you GO LIVE.",
  "components.setup.platforms.title": "Where do you stream?",
  "components.setup.platforms.use": "Use {platform}",
  "components.setup.privacy.note": "You can change this anytime in Settings.",
  "components.setup.privacy.title": "Your privacy",
  "components.setup.rail.net.bad":
    "The live needs about {mbps} Mbps, more than your connection uploads.",
  "components.setup.rail.net.measured": "Measured while you were connecting.",
  "components.setup.rail.net.ok":
    "The live uses about {mbps} Mbps. Plenty of room.",
  "components.setup.rail.net.title": "{mbps} Mbps upload",
  "components.setup.rail.net.warn":
    "The live uses about {mbps} Mbps. It fits, but it's tight.",
  "components.setup.rail.obs": "OBS",
  "components.setup.rail.obs.sub": "where the picture comes from",
  "components.setup.rail.platforms": "Platforms",
  "components.setup.rail.platforms.sub": "where the live shows up",
  "components.setup.rail.rehearsal": "Rehearsal",
  "components.setup.rail.rehearsal.sub": "the proof, with no audience",
  "components.setup.rail.skip": "Skip setup",
  "components.setup.rail.subtitle": "first-time setup",
  "components.setup.rail.time":
    "About 3 minutes. You can stop and finish later.",
  "components.setup.rehearsal.lead":
    "I run everything for about 30 seconds to prove the live reaches the platforms. Nobody sees it.",
  "components.setup.rehearsal.skip": "Skip the rehearsal",
  "components.setup.rehearsal.title": "Dress rehearsal, no audience",
  "components.setup.welcome.lead":
    "You send one stream from OBS and Corneta spreads it to Twitch, YouTube, Kick and Facebook at the same time. Let's get everything ready now.",
  "components.setup.welcome.promise":
    "Three steps, and you finish with a **real rehearsal**: the live reaches the platforms, and nobody sees it.",
  "components.setup.welcome.title": "Hey! Ready to go live everywhere?",
  "deck.again":
    "To pair again, make a new QR code on the PC at {where} and scan it with your camera.",
  "deck.alert.black.action": "Switch scene",
  "deck.alert.black.body":
    "The OBS picture has been all black for a few seconds.",
  "deck.alert.black.title": "Your stream is showing a black screen",
  "deck.alert.frozen.action": "Switch scene",
  "deck.alert.frozen.body": "The OBS picture hasn't moved for over 20 s.",
  "deck.alert.frozen.title": "Your stream picture is frozen",
  "deck.alert.close": "Dismiss: {title}",
  "deck.alert.mic.action": "Unmute mic",
  "deck.alert.mic.body": "Your mic is muted in OBS and you're live.",
  "deck.alert.mic.title": "You're muted",
  "deck.alert.reconnecting.body":
    "It comes back on its own. The other platforms stay live.",
  "deck.alert.reconnecting.title": "Reconnecting: {platforms}",
  "deck.alert.silent.body": "No sound has come out of OBS for over 30 s.",
  "deck.alert.silent.title": "Your stream has no sound",
  "deck.alert.signal.body":
    "Corneta isn't receiving anything from OBS. Check that it's still streaming.",
  "deck.alert.signal.bodyBrb": "BE RIGHT BACK took over until OBS comes back.",
  "deck.alert.signal.title": "The OBS signal dropped",
  "deck.catalog.brb": "Puts the BE RIGHT BACK screen on air and takes it off.",
  "deck.catalog.break":
    "Turns on BE RIGHT BACK, mutes the mic, posts a note in chat and marks the moment.",
  "deck.catalog.bye":
    "Thanks everyone in chat and marks the sign-off. Doesn't end the stream.",
  "deck.catalog.groupChat": "Chat",
  "deck.catalog.groupCombos": "Combos",
  "deck.catalog.groupLive": "Stream",
  "deck.catalog.groupObs": "OBS",
  "deck.catalog.lede": "Pick what the button does. You can have up to 10.",
  "deck.catalog.mark":
    "Drops a marker into the report and the VOD, where the platform allows it.",
  "deck.catalog.mic": "Mutes and unmutes your mic in OBS.",
  "deck.catalog.newCombo": "Put scene, marker, chat and more in one button",
  "deck.catalog.pause":
    "Takes only {platform} off air, without touching the others.",
  "deck.catalog.pauseHint":
    "Buttons to pause one platform show up once it's turned on on the PC.",
  "deck.catalog.say":
    "Posts a ready-made or custom message in every chat or just one.",
  "deck.catalog.scene": "Picks the OBS scene that goes on air.",
  "deck.catalog.stop":
    "Ends the stream on every platform when you hold the button.",
  "deck.catalog.streamInfo":
    "Changes title and game on the platforms you signed in to through Corneta.",
  "deck.catalog.title": "Add a button",
  "deck.catalog.used": "Already on the deck",
  "deck.chat.empty":
    "Messages from every platform show up here as they arrive.",
  "deck.chat.emptyTitle": "Chat is quiet",
  "deck.chat.first": "1st time",
  "deck.chat.highlight.clear": "Remove",
  "deck.chat.highlight.onScreen": "On screen: {author}",
  "deck.chat.highlight.show": "Show on screen",
  "deck.chat.message": "Message",
  "deck.chat.noSend": "To post from here, turn on chat sending on the PC.",
  "deck.chat.placeholder": "Write in chat…",
  "deck.chat.reply": "Reply",
  "deck.chat.returning": "Back",
  "deck.chat.send": "Send",
  "deck.chat.to": "Send to",
  "deck.chat.toAll": "All chats",
  "deck.chat.toAllShort": "All",
  "deck.chat.toCycle": "Send to: {platform}. Tap to change.",
  "deck.code.cancel": "Cancel",
  "deck.code.label": "Code {code}",
  "deck.code.lede":
    "Corneta will ask on the PC whether this phone can control your stream. If the code matches, click {allow} there.",
  "deck.code.title": "Check the code on the PC",
  "deck.code.waiting": "Waiting for you to allow it on the PC…",
  "deck.combo.addStep": "Add a step",
  "deck.combo.addThis": "Add",
  "deck.combo.brbOff": "Turn off",
  "deck.combo.brbOn": "Turn on",
  "deck.combo.break.chat": "Quick break, back in 5 min!",
  "deck.combo.bye.chat": "Thanks so much for watching, see you next time! 👋",
  "deck.combo.bye.mark": "Sign-off",
  "deck.combo.delete": "Delete combo",
  "deck.combo.deleteConfirm": "Tap again to delete",
  "deck.combo.down": "Move down: {step}",
  "deck.combo.editTitle": "Edit combo",
  "deck.combo.fullSteps": "You can have up to {n} steps per combo.",
  "deck.combo.lede":
    "Steps run in order. If one fails, the rest still run and I'll let you know.",
  "deck.combo.markLabel": "Moment name (optional)",
  "deck.combo.micMute": "Mute",
  "deck.combo.micOpen": "Unmute",
  "deck.combo.name": "Button name",
  "deck.combo.namePlaceholder": "Sponsor",
  "deck.combo.newTitle": "New combo",
  "deck.combo.noSteps": "Add at least one step.",
  "deck.combo.pause": "Pause",
  "deck.combo.platform": "Platform",
  "deck.combo.removeStep": "Remove: {step}",
  "deck.combo.resume": "Resume",
  "deck.combo.save": "Save combo",
  "deck.combo.sceneName": "Scene name in OBS",
  "deck.combo.short.brbOff": "Back",
  "deck.combo.short.brbOn": "BE RIGHT BACK",
  "deck.combo.short.mark": "Mark",
  "deck.combo.short.micMute": "Mic off",
  "deck.combo.short.micOpen": "Mic on",
  "deck.combo.short.say": "Chat",
  "deck.combo.short.wait": "{n} s",
  "deck.combo.step.brbOff": "Turn off BE RIGHT BACK",
  "deck.combo.step.brbOn": "Turn on BE RIGHT BACK",
  "deck.combo.step.mark": "Mark the moment",
  "deck.combo.step.markNamed": "Mark “{label}”",
  "deck.combo.step.micMute": "Mute the mic",
  "deck.combo.step.micOpen": "Unmute the mic",
  "deck.combo.step.pause": "Pause {platform}",
  "deck.combo.step.resume": "Resume {platform}",
  "deck.combo.step.sayAll": "Post in every chat: “{text}”",
  "deck.combo.step.sayOne": "Post in the {platform} chat: “{text}”",
  "deck.combo.step.scene": "Switch to the “{scene}” scene",
  "deck.combo.step.wait": "Wait {n} s",
  "deck.combo.steps": "Steps",
  "deck.combo.type.brb": "BE RIGHT BACK",
  "deck.combo.type.mark": "Mark a moment",
  "deck.combo.type.mic": "Microphone",
  "deck.combo.type.pause": "Pause a platform",
  "deck.combo.type.say": "Post in chat",
  "deck.combo.type.scene": "Switch scene",
  "deck.combo.type.wait": "Wait",
  "deck.combo.up": "Move up: {step}",
  "deck.combos.empty": "No combos yet. How about one for a sponsor read?",
  "deck.combos.full": "You can have up to {n} combos.",
  "deck.combos.lede":
    "One button that runs several steps in order. They're saved on the PC and work on every paired phone.",
  "deck.combos.new": "Create a combo",
  "deck.combos.title": "Combos",
  "deck.desktop.alreadyLive": "You're already live.",
  "deck.edit.add": "Add",
  "deck.edit.done": "Done",
  "deck.edit.empty": "The deck is empty. Add at least one button.",
  "deck.edit.hint": "Tap two buttons to swap them. The first one is big.",
  "deck.edit.hintPicked": "Now tap the button to swap with “{label}”.",
  "deck.edit.remove": "Remove {label} from the deck",
  "deck.edit.reset": "Default",
  "deck.edit.title": "Edit buttons",
  "deck.edit.wide": "Big, on top",
  "deck.event.markRaid": "Mark the moment",
  "deck.event.mention": "{user} mentioned you in chat · {platform}",
  "deck.event.thank": "Thank them in chat",
  "deck.event.thanks": "Thank you so much, {user}! 💛",
  "deck.notice.ingestRestarted.body":
    "It went down and Corneta brought it back on its own. OBS reconnects in a few seconds.",
  "deck.notice.ingestRestarted.title": "The ingest server is back",
  "deck.expired.lede":
    "Nobody allowed it on the PC in time. For safety, the request lasts 2 minutes.",
  "deck.expired.title": "The request expired",
  "deck.forgotten.lede":
    "It left the PC's list of phones and can't control your stream anymore.",
  "deck.forgotten.title": "This phone is disconnected",
  "deck.full.title": "Too many phones",
  "deck.head.brb": "BE RIGHT BACK",
  "deck.head.elapsed": "Live for {time}",
  "deck.head.live": "LIVE",
  "deck.head.off": "OFF AIR",
  "deck.head.starting": "GOING LIVE…",
  "deck.head.viewers": "viewers",
  "deck.head.viewersHint": "Viewers across all platforms",
  "deck.health.armed": "Armed",
  "deck.health.cpu": "Processor",
  "deck.health.dropped": "{n} dropped frames",
  "deck.health.fps": "{n} fps",
  "deck.health.gpu": "Graphics card",
  "deck.health.mic": "Microphone",
  "deck.health.micHint": "Connect OBS on the PC to control the mic.",
  "deck.health.micMuted": "Muted in OBS · nobody can hear you",
  "deck.health.micOpen": "On in OBS",
  "deck.health.mute": "Mute",
  "deck.health.off": "Off",
  "deck.health.offDetail": "Goes live with GO LIVE",
  "deck.health.pausedDetail": "Off air on this platform only",
  "deck.health.pc": "Your PC",
  "deck.health.pcHint": "what the stream and the game are using",
  "deck.health.platforms": "Platforms",
  "deck.health.protect.autoBitrate": "Auto-bitrate",
  "deck.health.protect.autoBitrate.desc": "Lowers quality before it freezes",
  "deck.health.protect.blackScreen": "Black screen alert",
  "deck.health.protect.blackScreen.desc":
    "Warns here if the picture goes black",
  "deck.health.protect.brb": "BE RIGHT BACK",
  "deck.health.protect.brb.desc": "If OBS drops, the break screen steps in",
  "deck.health.protect.frozen": "Frozen picture alert",
  "deck.health.protect.frozen.desc": "Warns here if the picture freezes",
  "deck.health.protect.silent": "No-sound alert",
  "deck.health.protect.silent.desc": "Warns here if the sound drops out",
  "deck.health.protections": "Protections",
  "deck.health.watching": "{n} watching",
  "deck.how.control": "You're in charge",
  "deck.how.controlBody":
    "You can remove the phone on the PC anytime, and the deck turns off with Corneta.",
  "deck.how.lede": "The deck is a page Corneta serves from your own PC.",
  "deck.how.ok": "Got it",
  "deck.how.screen": "Keep the screen on",
  "deck.how.screenBody":
    "Set the phone so the screen doesn't turn off while you use the deck.",
  "deck.how.secrets": "Nothing sensitive leaves the PC",
  "deck.how.secretsBody":
    "Stream keys, passwords and tokens never come to the phone.",
  "deck.how.title": "How it works",
  "deck.how.wifi": "Same Wi-Fi only",
  "deck.how.wifiBody":
    "The phone talks straight to the PC, with no server on the internet in between. Avoid public Wi-Fi.",
  "deck.invalid.lede": "Each QR code works once and lasts 2 minutes.",
  "deck.invalid.title": "That QR code is no longer valid",
  "deck.key.brb": "BE RIGHT BACK",
  "deck.key.brb.sub": "Puts the break screen on air",
  "deck.key.brb.subOn": "On air now · tap to come back",
  "deck.key.break": "Quick break",
  "deck.key.break.sub": "BE RIGHT BACK, mic and a note",
  "deck.key.bye": "Sign-off",
  "deck.key.bye.sub": "Thanks everyone in chat",
  "deck.key.holding": "Keep holding…",
  "deck.key.mark": "Mark this moment",
  "deck.key.mark.last": "Last: {at}",
  "deck.key.mark.lastLabel": "Last: {at} · {label}",
  "deck.key.mark.sub": "Goes into the stream report",
  "deck.key.mark.withName": "Mark with a name",
  "deck.key.mic": "Microphone",
  "deck.key.mic.muted": "Mic muted",
  "deck.key.mic.none": "Couldn't find the mic in OBS",
  "deck.key.mic.sub": "On · tap to mute",
  "deck.key.mic.subMuted": "Tap to unmute",
  "deck.key.obsOff": "OBS isn't connected",
  "deck.key.pause": "Pause {platform}",
  "deck.key.pause.blocked": "Only works while {platform} is live",
  "deck.key.pause.sub": "The others keep going",
  "deck.key.pause.subPaused": "Paused · tap to resume",
  "deck.key.resume": "Resume {platform}",
  "deck.key.say": "Chat message",
  "deck.key.say.none": "Turn on chat on the PC first",
  "deck.key.say.sub": "Ready-made or your own",
  "deck.key.scene": "Scene",
  "deck.key.scene.pick": "Pick the OBS scene",
  "deck.key.scene.sub": "On air: {scene}",
  "deck.key.stop": "End stream",
  "deck.key.stop.hint": "Hold for 1.5 s to end the stream",
  "deck.key.stop.sub": "Hold 1.5 s to end",
  "deck.key.title": "Title and game",
  "deck.key.title.sub": "Changes it on the platforms",
  "deck.labels.break": "Break",
  "deck.labels.clip": "For a clip",
  "deck.labels.fail": "Fail",
  "deck.labels.funny": "Funny",
  "deck.labels.goodPlay": "Great play",
  "deck.labels.lede": "The name goes into the report and the platform marker.",
  "deck.labels.mark": "Mark",
  "deck.labels.other": "Another name…",
  "deck.labels.otherLabel": "Another name for the moment",
  "deck.labels.raid": "Raid",
  "deck.labels.sponsor": "Sponsor",
  "deck.labels.title": "Mark with a name",
  "deck.link.body": "Trying again on my own…",
  "deck.link.bodyLive": "Trying again… Your stream is still live on the PC.",
  "deck.link.offToast": "No connection to the PC right now. I'll keep trying.",
  "deck.link.retry": "Try now",
  "deck.link.title": "No connection to the PC",
  "deck.lost.lede": "The phone lost the PC while waiting for you to allow it.",
  "deck.lost.title": "The connection dropped midway",
  "deck.menu.combos": "Combos",
  "deck.menu.combosHint": "Several steps in one button",
  "deck.menu.connected": "Connected to Corneta on {pc} over your home network.",
  "deck.menu.edit": "Edit buttons",
  "deck.menu.editHint": "Swap, reorder and add",
  "deck.menu.forget": "Disconnect this phone",
  "deck.menu.forgetConfirm": "Tap again to disconnect",
  "deck.menu.how": "How it works and safety",
  "deck.menu.howHint": "What the phone can and can't do",
  "deck.menu.open": "Deck menu",
  "deck.menu.prefs": "Personalize",
  "deck.menu.prefsHint": "Alerts, vibration and sizes on this phone",
  "deck.name.field": "This phone's name",
  "deck.name.found": "Found Corneta on the PC.",
  "deck.name.go": "Pair",
  "deck.name.help": "Up to 32 characters.",
  "deck.name.lede":
    "It's the name the PC shows when you allow it and in the list of phones.",
  "deck.name.looking": "Looking for the PC on the network…",
  "deck.name.placeholder": "Stream phone",
  "deck.name.title": "What should we call this phone?",
  "deck.notfound.guest": "Not a guest Wi-Fi?",
  "deck.notfound.guestBody":
    "Guest networks keep devices from seeing each other. Use your main network.",
  "deck.notfound.lede":
    "The phone couldn't reach the PC. Check these three things:",
  "deck.notfound.open": "Is Corneta open on the PC?",
  "deck.notfound.openBody":
    "It may be in the tray, near the clock. Deck mode needs to be on.",
  "deck.notfound.retry": "Try again",
  "deck.notfound.title": "Couldn't find Corneta",
  "deck.notfound.trying": "Trying…",
  "deck.notfound.wifi": "Is the phone on the same Wi-Fi as the PC?",
  "deck.notfound.wifiBody": "Mobile data can't reach the PC.",
  "deck.paired.keys": "Mark moments and turn on BE RIGHT BACK",
  "deck.paired.keysBody": "Without leaving your game or memorizing shortcuts.",
  "deck.paired.lede":
    "This phone now controls Corneta on {pc}. It works while it's on the same Wi-Fi as the PC.",
  "deck.paired.open": "Open the deck",
  "deck.paired.secretsBody": "Keys and passwords never come to the phone.",
  "deck.paired.see": "See the whole stream",
  "deck.paired.seeBody": "Viewers, chat and warnings from every platform.",
  "deck.paired.title": "Done, it's paired!",
  "deck.prefs.alertSample": "zeca_br brought a raid",
  "deck.prefs.alertSampleBody": "180 viewers · Twitch",
  "deck.prefs.alertTime": "How long alerts stay",
  "deck.prefs.alertTime.normal": "12 s",
  "deck.prefs.alertTime.normalName": "12 seconds",
  "deck.prefs.alertTime.short": "5 s",
  "deck.prefs.alertTime.shortName": "5 seconds",
  "deck.prefs.alertTime.sticky": "Until closed",
  "deck.prefs.alertTimeHint":
    "Raids, gifts and mentions. Problem alerts stay while the problem lasts.",
  "deck.prefs.alerts": "Alerts",
  "deck.prefs.alwaysOn":
    "Black screen, OBS signal and the connection to the PC always warn you: they're what saves the stream. Errors always show too.",
  "deck.prefs.chat": "Chat text",
  "deck.prefs.chatSample": "LOL what a play!",
  "deck.prefs.columns": "Buttons per row",
  "deck.prefs.columnsHint": "On an upright phone",
  "deck.prefs.columnsName": "{n} per row",
  "deck.prefs.density.compact": "Compact",
  "deck.prefs.density.large": "Large",
  "deck.prefs.density.normal": "Normal",
  "deck.prefs.hand": "Hand",
  "deck.prefs.hand.left": "Left-handed",
  "deck.prefs.hand.right": "Right-handed",
  "deck.prefs.handHint":
    "Left-handed: moment names and menu on the left; with the phone sideways, the buttons sit on the left.",
  "deck.prefs.keys": "Buttons",
  "deck.prefs.keysHint": "Compact hides the description to fit more",
  "deck.prefs.lede":
    "Only for this device: the PC and your other phones stay as they are.",
  "deck.prefs.look": "Look",
  "deck.prefs.notify": "Let me know about",
  "deck.prefs.notify.actions": "Other confirmations",
  "deck.prefs.notify.actionsHint": "BE RIGHT BACK, mic, scene, chat and title",
  "deck.prefs.notify.marks": "Marked moments",
  "deck.prefs.notify.marksHint": "The “Moment marked” confirmation",
  "deck.prefs.notify.mentions": "Chat mentions",
  "deck.prefs.notify.mentionsHint": "When someone writes @ with your name",
  "deck.prefs.notify.micMuted": "Muted mic while live",
  "deck.prefs.notify.micMutedHint":
    "Turn it off if you mute the mic on purpose",
  "deck.prefs.notify.money": "Tips and bits",
  "deck.prefs.notify.moneyHint": "Tips, bits, Super Chats and KICKs",
  "deck.prefs.notify.raids": "Raids",
  "deck.prefs.notify.subs": "Subs and gifts",
  "deck.prefs.notify.subsHint": "Subs, resubs, gifted subs and members",
  "deck.prefs.reset": "Back to defaults",
  "deck.prefs.size": "Size",
  "deck.prefs.size.l": "L",
  "deck.prefs.size.lName": "Large",
  "deck.prefs.size.m": "M",
  "deck.prefs.size.mName": "Medium",
  "deck.prefs.size.s": "S",
  "deck.prefs.size.sName": "Small",
  "deck.prefs.size.xl": "XL",
  "deck.prefs.size.xlName": "Extra large",
  "deck.prefs.theme": "Theme",
  "deck.prefs.theme.contrast": "Contrast",
  "deck.prefs.theme.contrastName": "High contrast",
  "deck.prefs.theme.dark": "Dark",
  "deck.prefs.theme.light": "Light",
  "deck.prefs.themeHint": "Light and high contrast help outdoors, in the sun.",
  "deck.prefs.title": "Personalize",
  "deck.prefs.ui": "Interface",
  "deck.prefs.uiHint": "Makes everything bigger or smaller at once",
  "deck.prefs.vibrate": "Vibrate the phone",
  "deck.prefs.vibrateHint": "On taps and alerts, where the browser allows it",
  "deck.prompt.allow": "Allow",
  "deck.prompt.allowed": "Paired “{name}”. It can control your stream now.",
  "deck.prompt.body":
    "It will be able to mark moments, turn on BE RIGHT BACK, switch scenes, post in chat, go live and end the stream. You can remove it anytime in Settings.",
  "deck.prompt.code": "Check that the phone shows this code:",
  "deck.prompt.refuse": "Decline",
  "deck.prompt.title": "Let “{name}” control your stream?",
  "deck.ready.connecting": "Connecting…",
  "deck.ready.count": "{n} of {total}",
  "deck.ready.errorTitle": "The last attempt failed",
  "deck.ready.goLive": "GO LIVE",
  "deck.ready.goLiveHint":
    "Hold 1 s to go live, just like the button on the PC.",
  "deck.ready.holdHint": "Hold for 1 s to go live",
  "deck.ready.lede": "Check here and go live without getting up.",
  "deck.ready.mic": "Microphone",
  "deck.ready.micMuted": "{name} · muted",
  "deck.ready.noPlatforms": "Turn on a platform on the PC to go live.",
  "deck.ready.obs": "OBS",
  "deck.ready.obsOff": "Couldn't find OBS. Open it on the PC.",
  "deck.ready.obsOn": "Connected",
  "deck.ready.obsScene": "Connected · scene {scene}",
  "deck.ready.platforms": "Platforms",
  "deck.ready.platformsNone":
    "No platform turned on. Turn on at least one on the PC.",
  "deck.ready.protections": "Protections",
  "deck.ready.protectionsNone": "None on",
  "deck.ready.startingLede":
    "Connecting to the platforms. You can put the phone down.",
  "deck.ready.startingTitle": "Going live…",
  "deck.ready.title": "Ready to go live?",
  "deck.ready.titleEmpty": "No title yet",
  "deck.ready.titleHint": "Tap to change",
  "deck.ready.titleSection": "Stream title",
  "deck.refused.lede": "Someone clicked Decline in Corneta on the PC.",
  "deck.refused.title": "The PC declined",
  "deck.repair.lede":
    "Deck mode now encrypts every session on your home network. Scan a fresh QR in Corneta on the PC to reconnect this phone.",
  "deck.repair.title": "Pair this phone again",
  "deck.revoked.lede":
    "Someone took this phone off the list in Corneta on the PC. It can't control your stream anymore.",
  "deck.revoked.title": "This phone was removed",
  "deck.say.back5": "Back in 5 min!",
  "deck.say.lede": "I post it in every connected chat.",
  "deck.say.ledeOne": "I post it only in the {platform} chat.",
  "deck.say.thanks": "Thanks so much for the support! 💛",
  "deck.say.title": "Chat message",
  "deck.say.welcome": "Welcome to the stream! 👋",
  "deck.scene.lede": "Pick what goes on air. I switch the scene right in OBS.",
  "deck.scene.none": "OBS has no scenes.",
  "deck.scene.onAir": "On air",
  "deck.scene.title": "Switch scene",
  "deck.searching.lede":
    "I'm looking for your PC on your home network. It only takes a moment.",
  "deck.searching.title": "Looking for Corneta…",
  "deck.side.label": "Chat and health",
  "deck.summary.copy": "Copy moments",
  "deck.summary.done": "Back to start",
  "deck.summary.lede": "Peak of {peak} across platforms.",
  "deck.summary.ledeMarks":
    "Peak of {peak} across platforms, and {marks} to turn into clips.",
  "deck.summary.ledeOnlyMarks": "{marks} to turn into clips.",
  "deck.summary.ledeQuiet": "The details are in the report on the PC.",
  "deck.summary.length": "{time} live.",
  "deck.summary.marks.one": "{n} marked moment",
  "deck.summary.marks.other": "{n} marked moments",
  "deck.summary.moment": "Moment",
  "deck.summary.moments": "Moments",
  "deck.summary.none": "No moments marked",
  "deck.summary.noneHint":
    "Next time, tap Mark this moment when something good happens.",
  "deck.summary.people.one": "{n} person",
  "deck.summary.people.other": "{n} people",
  "deck.summary.report":
    "The full report, with replay and charts, is on the PC under Reports.",
  "deck.summary.title": "That's a wrap!",
  "deck.tabs.chat": "Chat",
  "deck.tabs.deck": "Deck",
  "deck.tabs.health": "Health",
  "deck.tabs.label": "Deck sections",
  "deck.tabs.unread": "{n} new messages",
  "deck.target.bitrate": "Bitrate",
  "deck.target.brb": "BE RIGHT BACK",
  "deck.target.connecting": "Connecting",
  "deck.target.dropped": "Dropped frames",
  "deck.target.droppedHint": "Since the stream started",
  "deck.target.error": "Error",
  "deck.target.fps": "Frames per second",
  "deck.target.ledeLive": "All good here.",
  "deck.target.ledeOff": "Goes live together with GO LIVE.",
  "deck.target.ledePaused":
    "Only this one is off air. The other platforms keep going.",
  "deck.target.ledeReconnecting":
    "The connection dropped and I'm reconnecting on my own.",
  "deck.target.ledeSignal": "Corneta stopped receiving the picture from OBS.",
  "deck.target.live": "Live",
  "deck.target.off": "Off air",
  "deck.target.pause": "Pause only {platform}",
  "deck.target.paused": "Paused",
  "deck.target.reconnecting": "Reconnecting",
  "deck.target.resume": "Put {platform} back on air",
  "deck.target.signalLost": "No OBS signal",
  "deck.target.twins": "Pauses every {platform} channel together.",
  "deck.target.viewers": "Viewers",
  "deck.title.field": "Title",
  "deck.title.game": "Game or category",
  "deck.title.gameKeep": "Leave empty to keep it",
  "deck.title.lede":
    "I update it on the platforms you signed in to through Corneta.",
  "deck.title.save": "Save the title",
  "deck.title.saveLive": "Update the platforms",
  "deck.title.title": "Title and game",
  "deck.toast.brbOff": "You're back! Your content's on air again",
  "deck.toast.brbOffMic": "You're back! I unmuted your mic",
  "deck.toast.brbOn": "BE RIGHT BACK is on air — take your time",
  "deck.toast.break":
    "Quick break: BE RIGHT BACK on air, a note in chat and the moment marked",
  "deck.toast.breakNoChat":
    "Quick break: BE RIGHT BACK on air and the moment marked",
  "deck.toast.bye":
    "Thanked everyone in chat and marked the sign-off. You're still live.",
  "deck.toast.byeNoChat": "Marked the sign-off. You're still live.",
  "deck.toast.close": "Dismiss",
  "deck.toast.combo": "Ran the “{name}” combo",
  "deck.toast.comboDeleted": "Deleted the “{name}” combo",
  "deck.toast.comboPartial":
    "“{name}” combo: {done} of {total} steps worked. {error}",
  "deck.toast.comboSaved": "Saved the “{name}” combo",
  "deck.toast.copied": "Copied the moments with their times",
  "deck.toast.copyFailed": "This browser didn't allow copying.",
  "deck.toast.failed": "I couldn't reach the PC. Try again.",
  "deck.toast.highlightCleared": "Removed the message from OBS",
  "deck.toast.highlighted": "Highlighted {author} on OBS",
  "deck.toast.layoutSaved": "Saved your buttons",
  "deck.toast.markedLabel": "Marked “{label}” 📍 — it's in the report",
  "deck.toast.micMuted": "Muted your mic in OBS",
  "deck.toast.micOpen": "Unmuted your mic in OBS",
  "deck.toast.paused": "Paused {platform}. The others stay live.",
  "deck.toast.resumed": "{platform} is back on air",
  "deck.toast.scene": "Put the “{scene}” scene on air",
  "deck.toast.sentAll": "Posted in every chat",
  "deck.toast.sentOne": "Posted in the {platform} chat",
  "deck.toast.stopped": "Done! You're off air 👋",
  "deck.toast.titleAll": "Updated the title on {platforms}",
  "deck.toast.titleSaved":
    "Saved the title on the PC. It goes to the platforms you sign in to through Corneta.",
  "deck.unknown.lede": "It may have been removed, or Corneta was reinstalled.",
  "deck.unknown.title": "The PC didn't recognize this phone",
  "deck.welcome.lede":
    "On the PC, open Corneta at {where}, click Pair a phone and scan the QR code with your camera.",
  "deck.welcome.scan": "A new QR code each time",
  "deck.welcome.scanBody": "Each QR code lasts 2 minutes and works once.",
  "deck.welcome.title": "Pair this phone",
  "deck.welcome.wifi": "Same Wi-Fi as the PC",
  "deck.welcome.wifiBody":
    "The phone talks straight to the PC, without going through the internet.",
  "deck.where": "Settings → General → Deck mode",
  "encoding.wizard.manual.confirm": "I pasted them into OBS",
  "encoding.wizard.manual.confirm.other": "I pasted them into my app",
  "encoding.wizard.manual.confirm.streamlabs": "I pasted them into Streamlabs",
  "encoding.wizard.manual.confirmed":
    "Marked as pasted by hand. I can't check it from here.",
  "encoding.wizard.manual.undo": "Undo",
  "golive.bar.fix": "Fix it",
  "golive.bar.liveCount": "{live} of {total} on air",
  "golive.bar.noPlatform": "No platform turned on.",
  "golive.bar.noPlatform.detail":
    "Turn on at least one so the stream has somewhere to go.",
  "golive.bar.obs": "OBS isn't pointed here yet.",
  "golive.bar.obs.detail":
    "Set it up now, or go live and connect OBS after — I'll wait for the signal.",
  "golive.bar.partial.detail":
    "You can go live on the others now and leave {names} for later.",
  "golive.bar.pending": "Not ready yet: {names}.",
  "golive.bar.pending.detail": "Sign in or paste the key to go live.",
  "golive.bar.ready": "All set to go live.",
  "golive.bar.readyCount.one": "{count} platform",
  "golive.bar.readyCount.other": "{count} platforms",
  "golive.bar.readyTight": "Ready, but your upload may not keep up.",
  "golive.bar.readyUpload": "uses {need} of {have} Mbps",
  "golive.brb.armHint.title":
    "To pause with one click, turn on BE RIGHT BACK in Safety nets before your next stream.",
  "golive.chat.cantSend": "Sign in to send messages",
  "golive.chat.connect": "Connect chat",
  "golive.chat.connected": "connected",
  "golive.chat.none.body":
    "Pick your channels once and every platform's chat shows up here together.",
  "golive.chat.none.title": "Unified chat",
  "golive.chat.off.body": "Your channels are already set up — just connect.",
  "golive.chat.off.title": "Chat disconnected",
  "golive.chat.open": "Open",
  "golive.chat.placeholder": "Send to every chat",
  "golive.chat.send": "Send message",
  "golive.chat.setup": "Set up chat",
  "golive.chat.title": "Chat",
  "golive.cta.aria.partial": "Go live without {names}",
  "golive.cta.without": "without {names}",
  "golive.deckOffer.body":
    "Mark moments, turn on BE RIGHT BACK and follow chat without alt-tabbing. No app, no account.",
  "golive.deckOffer.cta": "Pair your phone",
  "golive.deckOffer.title": "Next live, want to run it from your phone?",
  "golive.destinations.add": "Add",
  "golive.destinations.auto": "automatic",
  "golive.destinations.manage": "Details",
  "golive.destinations.off": "not in this stream",
  "golive.destinations.pending": "needs setup",
  "golive.destinations.ready": "all set",
  "golive.destinations.title": "Where the stream goes",
  "golive.drawer.internet.fit.bad":
    "In {mode} mode your stream uses about {mbps} Mbps — more than your upload can take. Pick a lighter mode or turn off a platform.",
  "golive.drawer.internet.fit.ok":
    "In {mode} mode your stream uses about {mbps} Mbps — it fits with room to spare.",
  "golive.drawer.internet.fit.unknown":
    "In {mode} mode your stream uses about {mbps} Mbps. Measure your upload to see if it fits.",
  "golive.drawer.internet.fit.warn":
    "In {mode} mode your stream uses about {mbps} Mbps — it fits, with no room to spare. If your connection wobbles, the stream may stutter.",
  "golive.drawer.internet.measured": "upload on the last test",
  "golive.drawer.internet.modes": "Quality",
  "golive.drawer.internet.more": "Fine-tune quality",
  "golive.drawer.internet.subtitle":
    "Every platform uses your internet's upload.",
  "golive.drawer.internet.title": "Upload bandwidth",
  "golive.drawer.internet.unknown": "I haven't measured your upload yet.",
  "golive.drawer.obs.manual": "I'd rather set it up by hand",
  "golive.drawer.obs.notPointing":
    "not pointing here yet — use “Set it up for me” below",
  "golive.drawer.obs.subtitle":
    "Corneta takes the OBS picture and sends it to each platform.",
  "golive.drawer.encoder.subtitle":
    "Corneta takes its picture and sends it to every platform.",
  "golive.drawer.encoder.title": "Hook up {app}",
  "golive.drawer.obs.title": "Hook up OBS",
  "golive.drawer.platforms.add": "Add a platform",
  "golive.drawer.platforms.empty": "You don't have any platforms yet.",
  "golive.drawer.platforms.fixUrl": "Fix the address in Platforms",
  "golive.drawer.platforms.issue.noKey": "missing the key",
  "golive.drawer.platforms.issue.url": "missing the server address",
  "golive.drawer.platforms.manage": "Manage platforms",
  "golive.drawer.platforms.off": "not in this stream",
  "golive.drawer.platforms.ready": "all set",
  "golive.drawer.platforms.subtitle":
    "Turn them on or off and connect accounts without leaving.",
  "golive.drawer.platforms.title": "Platforms",
  "golive.drawer.platforms.youtubeAuto":
    "automatic — I create the broadcast when you GO LIVE",
  "golive.drawer.safety.more": "More safety settings",
  "golive.drawer.safety.note": "Protection helps, but it isn't a guarantee.",
  "golive.drawer.safety.subtitle":
    "What I do on my own if something goes wrong mid-stream.",
  "golive.drawer.safety.title": "Safety nets",
  "golive.error.help": "Ask for help",
  "golive.error.help.body":
    "Send these codes with the diagnostics file (Settings → General → Export diagnostics). They carry no key or password.",
  "golive.error.ingest.hint":
    "Nothing went to the platforms. Try again; if it repeats, ask for help.",
  "golive.error.ingest.title": "Didn't go live: Corneta's server didn't start",
  "golive.error.port.cta": "Use another port and try again",
  "golive.error.port.hint":
    "It's the port OBS sends me the picture through. It's usually another streaming program open at the same time. Your platforms received nothing.",
  "golive.error.port.repoint":
    "I changed the port, but couldn't tell OBS. Point it again from the OBS card before going live.",
  "golive.error.port.title":
    "Didn't go live: another program is using Corneta's port",
  "golive.error.retryOnly": "Just try again",
  "golive.header.subtitle.live":
    "You're on air. Follow each platform and the chat from here.",
  "golive.header.subtitle.starting":
    "Going live — each platform shows up here as soon as it connects.",
  "golive.list.join": "{head} and {last}",
  "golive.partial.turnedOff":
    "I left {names} out of this stream. Turn it back on in Platforms once it's fixed.",
  "golive.rehearsal.cta": "Rehearse",
  "golive.rehearsal.hint":
    "Tests the live for about 30 seconds without showing it to anyone",
  "golive.rehearsal.title": "Rehearsal, no audience",
  "golive.streamInfo.subtitle":
    "Changes the title on every platform you're signed in to, without opening each dashboard.",
  "golive.streamInfo.youtubeOptions": "YouTube options · {privacy}",
  "golive.tile.aria": "{label}: {value}. {sub}. See details",
  "golive.tile.internet.label": "Internet",
  "golive.tile.internet.testing": "Measuring…",
  "golive.tile.internet.testingSub": "testing your upload",
  "golive.tile.internet.unknown": "Not measured",
  "golive.tile.internet.unknownSub": "Measure now",
  "golive.tile.internet.uses": "the stream uses ~{mbps} Mbps",
  "golive.tile.obs.auth": "Password refused",
  "golive.tile.obs.checking": "Checking…",
  "golive.tile.obs.checkingSub": "checking OBS",
  "golive.tile.obs.fixSub": "Set it up for me",
  "golive.tile.obs.label": "OBS",
  "golive.tile.obs.manual": "Pasted by hand",
  "golive.tile.obs.manualSub": "not checked automatically",
  "golive.tile.obs.missing": "Not set up",
  "golive.tile.obs.notPointing": "Not pointing here yet",
  "golive.tile.obs.ok": "Set up",
  "golive.tile.obs.okSub": "pointed at Corneta",
  "golive.tile.platforms.label": "Platforms",
  "golive.tile.platforms.missing.one": "still missing: {names}",
  "golive.tile.platforms.missing.other": "still missing: {names}",
  "golive.tile.platforms.none": "None turned on",
  "golive.tile.platforms.noneSub": "Pick platforms",
  "golive.tile.platforms.partial": "{ready} of {total} ready",
  "golive.tile.platforms.ready.one": "{count} ready",
  "golive.tile.platforms.ready.other": "{count} ready",
  "golive.tile.safety.count": "{on} of {total} on",
  "golive.tile.safety.label": "Safety nets",
  "golive.tile.safety.noneSub": "none on",
  "golive.toast.stopArmed": "Press the shortcut again to end the live.",
  "platforms.footer.hint":
    "Drag the handle to reorder. Keys stay in your system credential vault, never in a file.",
  "platforms.picker.experimental": "They work, but may still change or fail.",
  "platforms.summary.allReady.one": "{count} platform ready to stream.",
  "platforms.summary.allReady.other":
    "All {count} platforms turned on are ready.",
  "platforms.summary.noneOn":
    "No platform turned on — turn on the ones that should get the stream.",
  "platforms.summary.partial":
    "{ready} of {total} turned on are ready. Fix what's missing right in the list.",
  "platforms.target.sub.noKey": "Missing the stream key",
  "platforms.target.sub.noUrl":
    "Missing the server address — open it to fill in",
  "platforms.target.sub.off": "Left out of upcoming streams",
  "platforms.target.sub.ready": "Key saved in your system credential vault",
  "platforms.target.sub.youtubeAuto":
    "Automatic YouTube — I create the broadcast when you GO LIVE",
  "reports.channel.audienceLatest": "Last reading: {status}",
  "reports.channel.audienceUnavailable":
    "audience unavailable for this reading",
  "chat.source.hint.twitch":
    "Just the channel name — whatever comes after twitch.tv/.",
  "chat.source.hint.youtube": "Your channel (@handle, URL or ID).",
  "chat.source.nickname": "Nickname",
  "chat.source.nickname.optional": "(optional)",
  "chat.source.nickname.placeholder": "e.g. Pitrol",
  "chat.source.noChannel": "no channel",
  "chat.source.placeholder.kick": "e.g. xqc",
  "chat.source.placeholder.cinefy": "e.g. kett",
  "chat.source.placeholder.twitch": "e.g. pitrol",
  "chat.source.placeholder.youtube": "e.g. @yourchannel",
  "chat.source.platformLabel": "Platform",
  "chat.source.remove": "Remove channel",
  "chat.source.toggle": "Turn {name} on or off",
  "chat.source.value.kick": "Name in the link",
  "chat.source.value.cinefy": "Name in the link",
  "chat.source.value.twitch": "Channel",
  "chat.source.value.youtube": "Channel",
  "chat.status.connecting": "connecting…",
  "chat.status.empty": "No channels yet",
  "chat.status.explain.connecting": "connecting…",
  "chat.status.explain.error":
    "dropped — check the channel name; I'm retrying on my own",
  "chat.status.explain.error.kick":
    "dropped — Kick sometimes blocks reading the chat; I'm retrying on my own",
  "chat.status.explain.error.cinefy":
    "dropped — the experimental Cinefy integration didn't answer; I'm retrying on my own",
  "chat.status.explain.error.youtube":
    "dropped — check the channel (@handle or URL); I'm retrying on my own",
  "chat.status.explain.live": "live",
  "chat.status.explain.waiting":
    "waiting for the stream to start — I'll connect on my own the moment it does",
  "chat.status.explain.waiting.youtube":
    "waiting for your YouTube stream to start — I'll connect on my own the moment it does",
  "chat.status.label.connecting": "connecting",
  "chat.status.label.dropped": "dropped",
  "chat.status.label.live": "live",
  "chat.status.label.waiting": "waiting",
  "chat.status.ready": "All set — just hit Connect",
  "chat.status.ready.auto":
    "All set — click Connect, or just go live and I'll connect on my own",
  "chat.status.tooltip": "{source}: {explain}",
  "chat.viewers.count": "{n} watching",
  "chat.viewers.tooltip.hide":
    "Click to hide (turn it back on in the settings)",
  "chat.viewers.tooltip.row": "{source}: {n}",
  "chat.youtube.apikey.check": "Check",
  "chat.youtube.apikey.checking": "Checking…",
  "chat.youtube.apikey.label": "YouTube API key",
  "chat.youtube.apikey.optional": "· optional (nice to have)",
  "chat.youtube.apikey.placeholder": "paste your API key (Data API v3)",
  "chat.youtube.apikey.tooltip":
    "Corneta reads the chat without it and, with YouTube connected in the Account tab, updates the “watching” count every 2 minutes. With it, the count updates every 30 seconds and doesn't depend on the login.",
  "chat.youtube.creds.guide.hide": "hide the guide",
  "chat.youtube.creds.guide.show": "how do I get these?",
  "chat.youtube.creds.saved.toast":
    "Saved your YouTube credentials in your system credential vault 🔒",
  "settings.deck.desc":
    "Use your phone as a stream panel: mark moments, turn on BE RIGHT BACK, switch scenes and follow chat without leaving your game.",
  "settings.deck.device.connected": "Connected now",
  "settings.deck.device.paired": "Paired on {date}",
  "settings.deck.device.remove": "Remove",
  "settings.deck.device.removeConfirm": "Click again to remove",
  "settings.deck.device.removed":
    "Removed “{name}”. It can't control your stream anymore.",
  "settings.deck.devices": "Paired phones",
  "settings.deck.devices.empty": "No paired phones yet.",
  "settings.deck.note":
    "Works only on the same Wi-Fi. Stream keys, passwords and tokens never leave the PC. Avoid using it on public Wi-Fi.",
  "settings.deck.pair": "Pair a phone",
  "settings.deck.pair.close": "Close",
  "settings.deck.pair.copied":
    "Copied the link. Open it on your phone within 2 minutes.",
  "settings.deck.pair.copy": "Copy link",
  "settings.deck.pair.expired": "This QR code expired. Make a new one.",
  "settings.deck.pair.expires": "This QR code is good for {time} more.",
  "settings.deck.pair.lede": "Scan it with your phone's camera.",
  "settings.deck.pair.loading": "Making the QR code…",
  "settings.deck.pair.qrAlt": "QR code to pair your phone",
  "settings.deck.pair.renew": "New QR code",
  "settings.deck.pair.step1": "Put the phone on the same Wi-Fi as the PC.",
  "settings.deck.pair.step2":
    "Point the camera at the QR code and open the link.",
  "settings.deck.pair.step3": "Check the code and click Allow here on the PC.",
  "settings.deck.pair.title": "Pair a phone",
  "settings.deck.status.noNetwork":
    "On, but I couldn't find your home network. Connect the PC to Wi-Fi or a cable.",
  "settings.deck.status.on": "Ready on your home network at {address}",
  "settings.deck.status.starting": "Starting…",
  "settings.deck.title": "Deck mode",
  "settings.deck.toggle": "Turn on deck mode",
  "settings.deck.toggle.desc":
    "Opens a page on your home network, only for phones you pair. The first time, your system may ask for local network access: allow it on private networks.",
  "sidebar.aria": "Main navigation",
  "sidebar.group.live": "Streaming",
  "sidebar.group.prepare": "Set up",
  "sidebar.pending.title": "A platform still needs setup",
  "youtube.recovery.open": "Recover YouTube",
  "youtube.recovery.loading": "Checking recovery for this installation…",
  "youtube.recovery.loadFailed":
    "I couldn't check the pending broadcast. Try again.",
  "youtube.recovery.none":
    "No pending broadcast in this installation. You can use YouTube autopilot again.",
  "youtube.recovery.pending":
    "Corneta hasn't confirmed that the previous broadcast ended. Retrying ends it if it is live on YouTube. If it hasn't started, cancel it in YouTube Studio and check again. Corneta never deletes broadcasts automatically.",
  "youtube.recovery.unknown":
    "The connection failed during creation and YouTube didn't confirm the outcome. Open YouTube Studio and end or cancel any pending broadcast created by Corneta before allowing another attempt.",
  "youtube.recovery.studio": "Open YouTube Studio",
  "youtube.recovery.stopFirst":
    "Stop streaming in Corneta before recovering YouTube.",
  "youtube.recovery.confirm":
    "I checked YouTube Studio and ended or cancelled the pending broadcasts created by Corneta.",
  "youtube.recovery.acknowledge": "Confirm review and allow another attempt",
  "youtube.recovery.retry": "Retry ending the pending broadcast",
  "youtube.recovery.check": "Check again",
  "chat.youtube.guide.step1":
    "Open the Google Cloud Console and create a project (any name works, say “Corneta”). When you're done, check up top that the new project is the one selected.",
  "chat.youtube.guide.step2":
    "In the **☰ menu → APIs & Services → Library**, search for **YouTube Data API v3** and click **Enable**.",
  "chat.youtube.guide.step3":
    "Still under **APIs & Services**, look for **OAuth consent screen** (newer versions call it **Audience** or **Branding**). If it asks for **User type**, pick **External** and move on.",
  "chat.youtube.guide.step4":
    "Fill in the **required fields**: **App name** (whatever you want), **User support email** (your email) and, further down, **Developer contact email** (your email again). Save and continue.",
  "chat.youtube.guide.step5":
    "Find the **Test users** section (it's on the **Audience** tab) and **add the email of your YouTube account**. Without that, the sign-in doesn't even work.",
  "chat.youtube.guide.step6":
    "Under **Credentials → Create credentials → OAuth client ID**, pick the type **TVs and Limited Input devices** and create it.",
  "chat.youtube.guide.step7":
    "Copy the **Client ID** and the **Client Secret** and paste them down here. ↓",
  "chat.youtube.guide.warn.label": "⚠️ Heads up:",
  "chat.youtube.guide.warn.text":
    "while your app stays in **“Testing”** mode — the normal thing, without going through Google's verification — the YouTube sign-in **expires every ~7 days**. When it drops, come back here and click **Sign in** again. That's why adding yourself as a **Test user** isn't optional (publishing/verifying the app is, and it's a lot more paperwork).",

  "components.app.live.aria.error": "The stream hit an error",
  "components.app.live.aria.live": "Live on every platform",
  "components.app.live.aria.live.down.one": "On air, but {count} platform down",
  "components.app.live.aria.live.down.other":
    "On air, but {count} platforms down",
  "components.app.live.aria.connectingTargets":
    "OBS connected; connecting to the platforms",
  "components.app.live.aria.starting": "Waiting for OBS to connect",
  "components.app.live.aria.stopped": "Off air",
  "components.app.loading.boot": "Opening your workbench…",
  "components.app.loading.error":
    "Couldn't read your settings. Try again — if it keeps happening, open the logs and send them my way.",
  "components.app.loading.screen": "Tuning this screen…",
  "components.legal.accept":
    "By continuing, you accept the {terms} and the {privacy}.",
  "components.legal.link.privacy": "Privacy policy",
  "components.legal.link.terms": "Terms of use",
  "components.onboarding.dismissed.toast":
    "No rush — first-time setup lives in About → Redo first-time setup.",
  "components.onboarding.legalUpdate.body":
    "We updated the Terms of use and the Privacy policy. Take a look at what changed — if you keep using Corneta, you're accepting the new version.",
  "components.onboarding.legalUpdate.cta": "Accept and continue",
  "components.onboarding.legalUpdate.title": "The terms changed",
  "components.telemetry.crashes.body":
    "On when you have not made a choice. Sends the failure stage and code, with names, paths and your text removed before leaving.",
  "components.telemetry.crashes.title": "Send crash reports",
  "components.telemetry.notice.allowed":
    "May be sent: version, screen/stage, outcome, enumerated platform, system categories, and random correlation IDs.",
  "components.telemetry.notice.details":
    "What may be sent — and what never leaves",
  "components.telemetry.notice.error":
    "Couldn't save your choice. Check the options and try again.",
  "components.telemetry.notice.forbidden":
    "Never included in an event: stream keys, tokens, chat, title/category, OCR, images, audio, video, local paths, hostname, IP as a property, or raw logs.",
  "components.telemetry.notice.none": "Turn both off",
  "components.telemetry.notice.privacy":
    "This is pseudonymized technical data, processed by PostHog for up to 90 days.",
  "components.telemetry.notice.privacyLink": "Read the privacy policy",
  "components.telemetry.notice.save": "Save my choices",
  "components.telemetry.notice.saved": "Saved your choice.",
  "components.telemetry.notice.subtitle":
    "Without a previous choice, usage data is off and crash reports are on. Your previous choices are kept. You can change them here or in Settings.",
  "components.telemetry.notice.title": "Your telemetry choices",
  "components.telemetry.usage.body":
    "Only if you enable it: future stages, version, system categories and outcomes — never stream content or events from before you enabled it.",
  "components.telemetry.usage.title": "Send usage data",
  "components.toaster.dismiss.aria": "Close notice",
  "components.toaster.region.aria": "Notices",
  "components.ui.copied": "Copied",
  "components.ui.copy": "Copy",
  "components.ui.copy.aria": "Copy {label}",
  "components.ui.experimental.label": "experimental",
  "components.ui.experimental.title":
    "Experimental feature — we're still testing it, so it might break or change",
  "components.ui.hint.aria": "Help",
  "components.update.blocked.live":
    "You're live — installing now would kill the stream.",
  "components.update.check.busy": "Looking…",
  "components.update.check.cta": "Check for a new version",
  "components.update.store.check": "Check Microsoft Store",
  "components.update.store.headline": "Update available in Microsoft Store",
  "components.update.store.found":
    "The Store has an update — the notice is up top.",
  "components.update.store.current":
    "No update is available for this device in Microsoft Store.",
  "components.update.store.ready":
    "Microsoft Store will ask for confirmation. Corneta may close during installation.",
  "components.update.store.installing": "Finishing through Microsoft Store…",
  "components.update.cancelled":
    "Update cancelled. You can try again whenever you're ready.",
  "components.update.check.error": "Couldn't check right now: {error}",
  "components.update.check.found":
    "Corneta {version} is out — the notice is up top.",
  "components.update.check.none":
    "Nothing new here — you're already on {version}.",
  "components.update.cta": "Update now",
  "components.update.cta.blocked.title":
    "Can't restart in the middle of a stream",
  "components.update.dismiss.aria": "Close the update notice",
  "components.update.dismiss.title":
    "Close the notice — I'll bring it back on the next check",
  "components.update.downloading": "Downloading…",
  "components.update.downloading.pct": "Downloading {pct}%",
  "components.update.headline": "Corneta {version} is out",
  "components.update.inProgress": "Corneta is updating",
  "components.update.installing": "Installing and restarting…",
  "components.update.install.error": "Couldn't install it: {error}",
  "components.update.installed.toast":
    "Installed it — close and reopen Corneta to finish.",
  "components.update.ready": "I'll install it and reopen in a second.",

  "core.auth.login.error.fallback": "couldn't log in",
  "core.config.saveFailed":
    "Couldn't save your settings. Check your disk space and try again.",
  "core.config.setAside":
    "Couldn't read your settings and started fresh. The old file was kept as {file}.",
  "core.chat.autoConnect.failed":
    "Couldn't connect the chat on my own — open the Chat screen and hit Connect.",
  "core.mesa.camera.blocked":
    "Couldn't open your camera and mic — access is blocked. Allow Corneta in your privacy settings.",
  "core.mesa.camera.busy":
    "Couldn't open your camera — is another app using it? Close it and turn it on again.",
  "core.mesa.camera.failed":
    "Couldn't open your camera — check that no other program is using it.",
  "core.mesa.error.badInviteAddress":
    "The invite address isn't valid — ask your host for a new one.",
  "core.mesa.error.hostGone": "The Table dropped, or the host left for good.",
  "core.mesa.error.hostUnreachable":
    "Couldn't reach the host — are you two on the same network?",
  "core.mesa.error.joinRefused":
    "The Table turned you away — check the invite or ask the host for a new one.",
  "core.mesa.error.peerTaken":
    "Somebody already took your seat at the Table — hang on a sec and try again.",
  "core.mesa.error.roomFull":
    "The Table is full — it seats {max}. Wait for someone to leave and try again.",
  "core.mesa.invite.invalid": "That invite isn't valid. Check the code.",
  "core.mesa.invite.loopback":
    "That invite points at a local address. Ask the host for a new one.",
  "core.mesa.needsInstalledApp":
    "The Table needs the installed app (it runs a server on your PC).",
  "core.mesa.noLanNetwork":
    "No local network — I can't make an invite anybody can connect to.",
  "core.mesa.obs.addFailed":
    "Couldn't put the Table into OBS — check that OBS is open with WebSocket turned on.",
  "core.mesa.obs.added": "Put the Table into your OBS scene 🎥",
  "core.mesa.obs.connecting": "Connecting to the Table… try again in a sec.",
  "core.mesa.obs.layoutUpdateFailed":
    "Couldn't update your OBS layout — check that OBS is open.",
  "core.mesa.obs.layoutUpdated": "Updated your OBS layout",
  "core.mesa.obs.removeFailed":
    "Couldn't take the Table out of OBS — check that OBS is open.",
  "core.mesa.obs.removed": "Took the Table out of OBS.",
  "core.mesa.peer.unknownName": "guest",
  "core.mesa.server.startFailed":
    "Couldn't start the Table server — is there another Corneta open? Close it and try again.",
  "core.mock.alert.resub.message": "thanks for everything!",
  "core.mock.alert.reward.message": "play the one from the start",
  "core.mock.alert.reward.title": "Song request",
  "core.mock.chat.announcement": "Community tournament tonight at 9pm!",
  "core.mock.chat.first": "first time here, this is great",
  "core.mock.chat.pinned": "Chat rules: respect above all 👇",
  "core.mock.chat.poll.a": "Horror",
  "core.mock.chat.poll.b": "Racing",
  "core.mock.chat.poll.c": "Fighting",
  "core.mock.chat.poll.question": "Which game next stream?",
  "core.mock.chat.reply": "totally agree",
  "core.mock.chat.streak": "{user} watched 7 streams in a row",
  "core.mock.alert.superchat.message": "shout me out!",
  "core.mock.alert.tier.member": "Member",
  "core.mock.alertToken.ok": "demo: token works",
  "core.mock.captureFrame.unavailable":
    "grabbing a frame only works in the installed app, and only while you're live",
  "core.mock.chat.msg.1": "yo yo!",
  "core.mock.chat.msg.10": "📣📣📣",
  "core.mock.chat.msg.11": "you called it 📣",
  "core.mock.chat.msg.12": "GG",
  "core.mock.chat.msg.13": "anyone else freezing?",
  "core.mock.chat.msg.14": "run it back!",
  "core.mock.chat.msg.2": "lmaooo",
  "core.mock.chat.msg.3": "what's the build?",
  "core.mock.chat.msg.4": "first 🎉",
  "core.mock.chat.msg.5": "you lagging over there?",
  "core.mock.chat.msg.6": "audio's low",
  "core.mock.chat.msg.7": "great stream!",
  "core.mock.chat.msg.8": "shout out to Texas",
  "core.mock.chat.msg.9": "what game is this?",
  "core.mock.chat.self": "you",
  "core.mock.marker.twitchDropped": "Twitch dropped",
  "core.mock.target.test.ok": "demo: reachable",
  "core.mock.youtubeKey.ok": "demo: key works",
  "core.platform.custom.name": "Custom RTMP",
  "core.platform.custom.note":
    "You type the RTMP or RTMPS address — works for any compatible destination that isn't on the list.",
  "core.platform.facebook.note":
    "Only takes an encrypted connection (RTMPS). The old unprotected way is gone — the URL already filled in here is the right one.",
  "core.platform.instagram.note":
    "Instagram doesn't officially take a stream from outside — use a service that generates an RTMP URL for your profile, then paste the URL and the stream key here. Still experimental, and it can fail.",
  "core.platform.kick.note":
    "The stream key comes from your Kick creator dashboard. The URL is already filled in with the default server — if your dashboard shows a different one, just swap it here.",
  "core.platform.tagline.custom": "Any RTMP or RTMPS server",
  "core.platform.tagline.facebook": "Go live on a Page or a profile",
  "core.platform.tagline.instagram":
    "Vertical video — no official way in, so it can drop",
  "core.platform.tagline.kick": "Same deal as Twitch",
  "core.platform.tagline.tiktok":
    "Vertical video — your account has to be approved",
  "core.platform.tagline.twitch": "Your usual stream",
  "core.platform.tagline.x": "You grab the key in Media Studio",
  "core.platform.tagline.youtube": "Handles high quality just fine",
  "core.platform.tiktok.note":
    "Vertical video (720×1280, the shape of a phone screen). To go live, TikTok has to approve your account — and not everybody can get a stream key on their own.",
  "core.platform.twitch.note":
    "If you're not a partner, Twitch tops out around 6000 kbps. Its closest server to Brazil is in São Paulo — the closer you are, the fewer hiccups.",
  "core.platform.x.note":
    "The URL and the stream key come from X's Media Studio (Producer tab) — the link down here takes you there.",
  "core.platform.youtube.note":
    "Tell OBS to send a keyframe (the frame that restarts the picture) every 2s — 4s at most.",
  "core.profile.default.name": "Default",
  "core.target.issue.badUrl": "URL isn't valid — use rtmp:// or rtmps://",
  "core.target.issue.noKey": "no stream key",
  "core.target.issue.noName": "no name",
  "core.target.issue.noUrl": "no URL set",

  "encoding.band.cta.hybridOk": "Switch to Smart — it fits your upload",
  "encoding.band.cta.hybridWarn":
    "Switch to Smart — right at the edge, but it makes it",
  "encoding.band.fix.passthrough":
    "Turn the **Bitrate** down in OBS ({link}) or take a platform off.",
  "encoding.band.fix.passthrough.link": "see the guide →",
  "encoding.band.fix.tuning":
    "Turn the quality down in the {link}, or take a platform off.",
  "encoding.band.fix.tuning.link": "fine-tuning",
  "encoding.band.over.body":
    "This mode wants **{bitrate}** of upload, but I measured your internet at **{mbps} Mbps**. It's going to stutter mid-stream.",
  "encoding.card.upload.label": "Upload",
  "encoding.close": "Close",
  "encoding.encoder.cpu": "Processor (x264)",
  "encoding.encoder.gpu": "Graphics card ({label})",
  "encoding.encoders.error":
    "Couldn't check what this machine has for re-encoding — try again.",
  "encoding.encoders.loading": "Checking what this machine has…",
  "encoding.encoders.noHw":
    "No graphics card here — it runs on the processor, it just hits a lot harder.",
  "encoding.encoders.title": "What converts video on this machine",
  "encoding.encoders.unavailable.sr": "(not available on this machine)",
  "encoding.empty.cta": "Turn a platform on",
  "encoding.empty.title": "No platform is on",
  "encoding.fit.bad": "more than your upload can take",
  "encoding.fit.ok": "fits your upload with room to spare",
  "encoding.fit.warn": "right at the edge of your upload",
  "encoding.guide.badge.redo": "I convert it",
  "encoding.guide.copy.suffix": "— they get **exactly** what comes out of OBS",
  "encoding.guide.done": "OBS is all set",
  "encoding.guide.encoder.error":
    "Couldn't check this machine's encoders — try again under Quality.",
  "encoding.guide.encoder.checking": "Checking your graphics card…",
  "encoding.guide.encoder.cpuOnly": "Processor — it's what this machine has",
  "encoding.guide.noPlatforms":
    "(no platform on yet — the numbers below assume 1080p)",
  "encoding.guide.nohw.fps30":
    "No graphics card here, so your PC can struggle at {res}30: if the stream stutters or the game locks up, drop the output to 720p (Video tab), and outside a really fast game nobody notices.",
  "encoding.guide.nohw.fps60":
    "No graphics card here, so your PC can struggle at {res}60: if the stream stutters or the game locks up, drop the FPS to 30 (Video tab) — that's almost half the load, and outside a really fast game nobody notices.",
  "encoding.guide.path.lede": "OBS encodes your video **once**. From there:",
  "encoding.guide.path.title": "Where your video goes right now",
  "encoding.guide.row.bitrate": "Bitrate",
  "encoding.guide.row.bitrate.noteCopy":
    "above that, {platform} freezes your stream",
  "encoding.guide.row.bitrate.noteFree":
    "the better the signal, the better it all looks",
  "encoding.guide.row.encoder": "Encoder",
  "encoding.guide.row.keyframe": "Keyframe Interval",
  "encoding.guide.row.rateControl": "Rate Control",
  "encoding.guide.row.video": "Video (Video tab)",
  "encoding.guide.row.video.note720":
    "your platforms go out at 720p — anything more just hits your PC for nothing",
  "encoding.guide.row.video.noteFullHd":
    "same resolution as what goes out — keeps the picture from going soft",
  "encoding.guide.setup.title":
    "Set it up like this: OBS → Settings → **Output**",
  "encoding.guide.simpleMode":
    "In OBS's **Simple** output mode only bitrate and encoder show up — that already does the job. You set these by hand, no way around it.",
  "encoding.guide.title": "Getting the OBS quality right",
  "encoding.guide.why.cbr":
    "**CBR + a 2 s keyframe** is what the platforms require — anything else and the stream buffers for whoever's watching.",
  "encoding.guide.why.changed.strong": "Changed platforms?",
  "encoding.guide.why.changed.text":
    "Come back here — the numbers up top follow your setup.",
  "encoding.guide.why.onepass.strong": "One pass only.",
  "encoding.guide.why.onepass.text":
    "Converting the video for no reason just throws quality away.",
  "encoding.header.subtitle":
    "How good the picture goes out — and how much your PC sweats for it.",
  "encoding.header.title": "Quality",
  "encoding.load.label": "Load on your PC (estimated)",
  "encoding.load.word.easy": "easy",
  "encoding.load.word.heavy": "hits hard",
  "encoding.load.word.max": "maxed out",
  "encoding.load.word.warm": "warms up",
  "encoding.mode.hybrid.desc":
    "Only touches the platforms that need it. Figures it out on its own.",
  "encoding.mode.hybrid.tag": "Recommended",
  "encoding.mode.hybrid.title": "Smart",
  "encoding.mode.passthrough.desc":
    "The same picture goes to every platform, at the same settings.",
  "encoding.mode.passthrough.tag": "Lightest",
  "encoding.mode.passthrough.title": "Straight up",
  "encoding.mode.perPlatform.desc":
    "Best picture each platform can take, but it's the heaviest.",
  "encoding.mode.perPlatform.tag": "Max quality",
  "encoding.mode.perPlatform.title": "All out",
  "encoding.obs.guideLink": "See the full OBS guide →",
  "encoding.obs.lcd":
    "Platforms **on copy** need OBS at **~{bitrate}** — that's the most **{platform}** will take.",
  "encoding.obs.noCopy":
    "No platform is **on copy** right now: the better the signal out of OBS, the better everything looks.",
  "encoding.obs.path": "In OBS: Settings → Output → Bitrate. ",
  "encoding.sessions.over.hybrid":
    "This mode wants **{n} conversions on your graphics card** at the same time, but it should handle about **{max}**. It can fail mid-stream — switch a few platforms back to **Copy** in the fine-tuning.",
  "encoding.sessions.over.other":
    "This mode wants **{n} conversions on your graphics card** at the same time, but it should handle about **{max}**. It can fail mid-stream — switch to **Smart** or take a platform off.",
  "encoding.target.bitrate.aria": "{platform} bitrate in kbps",
  "encoding.target.bitrate.close": "close",
  "encoding.target.bitrate.edit": "edit the number",
  "encoding.target.bitrate.range": "between {min} and {max}",
  "encoding.target.bitrate.useRecommended": "use recommended ({kbps})",
  "encoding.target.codecReason":
    "Converted to H.264 because {platform} doesn't take {codec}.",
  "encoding.target.copy.badge": "on copy",
  "encoding.target.copy.body":
    "The quality is set in OBS (bitrate, resolution, fps).",
  "encoding.target.copy.codecWarn":
    "⚠ {platform} doesn't take {codec} on copy — switch to “Convert”",
  "encoding.target.copy.headline": "goes out exactly as OBS sends it",
  "encoding.target.copy.resolution": "resolution and fps: whatever OBS sends",
  "encoding.target.copy.verticalWarn":
    "⚠ it'll go out sideways here — switch to “Convert”",
  "encoding.target.encoder.aria": "What converts {platform}",
  "encoding.target.encoder.auto": "Automatic",
  "encoding.target.encoder.hint":
    "The graphics card spares your processor. The processor gives the best picture, but hits your PC harder.",
  "encoding.target.encoder.label": "What converts it",
  "encoding.target.encoder.uses": "uses {encoder}",
  "encoding.target.override.auto.copy": "Auto (copies)",
  "encoding.target.override.auto.transcode": "Auto (converts)",
  "encoding.target.override.copy": "Copy",
  "encoding.target.override.transcode": "Convert",
  "encoding.target.quality.custom": "custom",
  "encoding.target.quality.hint":
    "A better picture eats more upload. Standard is what the platform recommends.",
  "encoding.target.quality.label": "Picture quality",
  "encoding.target.quality.summary": "{stop} · {bitrate} · {link}",
  "encoding.target.reframe": "Crop it to 9:16",
  "encoding.target.stop.eco": "Light",
  "encoding.target.stop.sharp": "Sharp",
  "encoding.target.stop.standard": "Standard",
  "encoding.tuning.advanced": "(advanced)",
  "encoding.tuning.noPlatforms":
    "No platform is on. Turn one on in Platforms to tune its quality.",
  "encoding.tuning.passthrough.empty":
    "On **Straight up** there's nothing to tune here — the quality is set in OBS. ",
  "encoding.tuning.passthrough.guideLink": "See the OBS guide →",
  "encoding.tuning.title": "Fine-tuning per platform",
  "encoding.upload.measure.error":
    "Couldn't measure your upload — no internet?",
  "encoding.upload.measureAgain": "measure again",
  "encoding.upload.measureNow": "measure now",
  "encoding.upload.measured": "Your internet uploads at **~{mbps} Mbps**. ",
  "encoding.upload.measuring": "measuring…",
  "encoding.upload.onair": "I'll measure this after the stream.",
  "encoding.upload.unmeasured": "Haven't measured your internet yet. ",
  "encoding.vertical.cta.auto": "Back to Auto — it converts to vertical",
  "encoding.vertical.cta.hybrid": "Switch to Smart — it fixes this on its own",
  "encoding.vertical.warn.copy":
    "On copy, landscape video goes to **{platforms}**, and vertical is the only thing that works there — your stream goes out sideways or doesn't go out at all.",
  "encoding.vertical.warn.join": " and ",
  "encoding.vertical.warn.passthrough":
    "On Straight up, landscape video goes to **{platforms}**, and vertical is the only thing that works there — your stream goes out sideways or doesn't go out at all.",
  "encoding.wizard.cta.connecting": "Connecting…",
  "encoding.wizard.cta.done": "Close the guide",
  "encoding.wizard.cta.retry": "Try again",
  "encoding.wizard.error.auth.tip1":
    "Grab the right password in OBS: Tools → WebSocket Server Settings → Show Connect Info.",
  "encoding.wizard.error.auth.tip2":
    "Paste it into step 2 up there and try again.",
  "encoding.wizard.error.auth.tip3":
    "If “Enable Authentication” is unchecked in OBS, there's no password — leave the field empty.",
  "encoding.wizard.error.auth.title": "That WebSocket password didn't match.",
  "encoding.wizard.error.details": "Show the technical detail",
  "encoding.wizard.error.generic.tip1":
    "Check that OBS is open with the WebSocket on (Tools → WebSocket Server Settings).",
  "encoding.wizard.error.generic.tip2":
    "No worries — you can set it up by hand right below.",
  "encoding.wizard.error.generic.title": "Couldn't set OBS up on my own.",
  "encoding.wizard.error.notfound.tip1": "Is OBS open there on your PC?",
  "encoding.wizard.error.notfound.tip2":
    "Is the WebSocket on? Tools → WebSocket Server Settings → Enable WebSocket server.",
  "encoding.wizard.error.notfound.tip3": "Is the port still the default, 4455?",
  "encoding.wizard.error.notfound.tip4":
    "A firewall might be blocking the connection — let OBS through for me.",
  "encoding.wizard.error.notfound.title": "Couldn't find OBS to connect to.",
  "encoding.wizard.manual.key": "Stream key",
  "encoding.wizard.manual.lede":
    "Doing it by hand is quick too. In OBS: **Settings → Stream → Service “Custom”**, and paste these two fields:",
  "encoding.wizard.manual.lede.other":
    "In your app's stream settings, pick the **custom server (RTMP)** option and paste these two fields:",
  "encoding.wizard.manual.lede.streamlabs":
    "In Streamlabs, open **Settings → Stream**, click **Stream to custom ingest** and paste these two fields:",
  "encoding.wizard.manual.note.autostart":
    "With that pasted in, when you hit **GO LIVE** I'll try to hit play in OBS for you — if nothing happens, hit **Start Streaming** there yourself.",
  "encoding.wizard.manual.note.manual":
    "Pasted both into OBS? Then it's pointing at Corneta — no WebSocket in the middle.",
  "encoding.wizard.manual.note.other":
    "When you stream, press **GO LIVE** here first, then start the stream in your app.",
  "encoding.wizard.manual.note.streamlabs":
    "When you stream, press **GO LIVE** here first, then start the stream in Streamlabs.",
  "encoding.wizard.manual.server": "Server",
  "encoding.wizard.manual.toggle": "I'd rather set it up by hand",
  "encoding.wizard.ok.autostart":
    "Connected! OBS is pointing at Corneta now. When you hit **GO LIVE**, I'll tell OBS to start streaming on its own.",
  "encoding.wizard.ok.manual":
    "Connected! OBS is pointing at Corneta now. When it's stream time, just click **Start Streaming** in OBS.",
  "encoding.wizard.step2.body":
    "If **Enable Authentication** is checked, click **Show Connect Info**, copy it and paste it here. No password? Leave it empty.",
  "encoding.wizard.step2.placeholder": "WebSocket password",
  "encoding.wizard.step2.title": "Password (if there is one)",
  "encoding.wizard.subtitle": "Corneta sets OBS up for you.",
  "encoding.wizard.title": "Connect to OBS",

  "golive.band.test": "Measure now",
  "golive.band.test.disabledTitle":
    "Your stream is coming up — measuring now would steal bandwidth from it",
  "golive.band.testing": "Testing…",
  "golive.bar.dismiss.aria": "Dismiss this warning",
  "golive.bar.down": "{n} platform(s) down",
  "golive.bar.error.aria": "Open the live panel — the stream went down",
  "golive.bar.error.hint": "click here to see what happened and try again",
  "golive.bar.error.title": "The stream went down",
  "golive.bar.onAir": "on air",
  "golive.bar.open.aria": "Open the live panel",
  "golive.bar.panel": "Panel",
  "golive.bar.protection.bitrate": "Auto-bitrate",
  "golive.bar.protection.brb": "BE RIGHT BACK",
  "golive.bar.connectingTargets":
    "OBS connected · connecting to the platforms…",
  "golive.bar.waitingObs": "Waiting for OBS…",
  "golive.bar.watching": "watching",
  "golive.block.updating":
    "Corneta is updating. Wait for it to reopen before starting your stream.",
  "golive.brb.back": "I'm back!",
  "golive.brb.now": "BE RIGHT BACK now",
  "golive.brb.title.back":
    "Takes BE RIGHT BACK off air and brings your content back",
  "golive.brb.title.on":
    "Puts the “BE RIGHT BACK” screen on air (with your mic muted)",
  "golive.brb.toast.back": "You're back! Your content's on air again",
  "golive.brb.toast.on":
    "BE RIGHT BACK is on air — go ahead, your mic is muted",
  "golive.cancel": "Cancel",
  "golive.checkup.checking": "checking…",
  "golive.checkup.encoder": "Encoder available",
  "golive.checkup.obsPointing": "OBS pointing at Corneta",
  "golive.checkup.state.bad": "problem",
  "golive.checkup.state.ok": "done",
  "golive.checkup.state.warn": "missing",
  "golive.checkup.tip":
    "In OBS, under {caminho}, check {taxa} and {keyframe}. Simple mode doesn't show the keyframe interval, and YouTube usually asks for 2 s.",
  "golive.checkup.tip.keyframe": "Keyframe Interval: 2",
  "golive.checkup.tip.path":
    "Settings → Output → Output Mode: Advanced → Streaming tab",
  "golive.checkup.tip.rateControl": "Rate Control: CBR",
  "golive.cta": "GO LIVE",
  "golive.cta.aria": "Go live",
  "golive.error.body": "The stream stopped. Check the logs or try again.",
  "golive.error.errorId": "Error ID",
  "golive.error.logs": "See the logs",
  "golive.error.operationId": "Operation ID",
  "golive.error.retry": "Try again",
  "golive.error.title": "Couldn't get your stream on air",
  "golive.header.subtitle":
    "Check everything's ready, give it a title, and go live everywhere at once.",
  "golive.header.title": "Live",
  "golive.machine.label": "Your machine",
  "golive.marker.button": "Mark this moment",
  "golive.marker.title": "Drop a marker into the report",
  "golive.marker.titleShortcut":
    "Drop a marker into the report (shortcut: {shortcut})",
  "golive.obs.check": "Check OBS",
  "golive.obs.field.key": "Stream key",
  "golive.obs.field.server": "Server",
  "golive.obs.fixForMe": "Set it up for me",
  "golive.obs.hint": "In OBS: {caminho} and paste the two fields below.",
  "golive.obs.hint.path": "Settings → Stream → Service “Custom”",
  "golive.obs.key.note":
    "This key is just between OBS and Corneta — it's not from any platform.",
  "golive.obs.qualityGuide": "What's the best quality for OBS? Quick guide →",
  "golive.obs.startStreamingButton": "Start Streaming",
  "golive.onlyWhenLive": "Available once you're live",
  "golive.preflight.body":
    "You can go live anyway — the stream only starts when OBS sends the video.",
  "golive.preflight.goAnyway": "Go anyway",
  "golive.preflight.title": "OBS isn't pointing here yet",
  "golive.rescue.authFailed":
    "Found OBS, but the WebSocket password didn't match — check it under Settings → OBS.",
  "golive.rescue.body": "Is it open? Did you hit {botao}?",
  "golive.rescue.notPointing": "Found OBS, but it's not pointing at Corneta.",
  "golive.rescue.notReachable":
    "Couldn't find OBS around here — looks like it's closed, or the WebSocket is off.",
  "golive.rescue.title": "OBS hasn't connected yet",
  "golive.security.bitrate.desc":
    "if your internet chokes, I drop the quality before the stream freezes",
  "golive.security.bitrate.desc.off":
    "if your internet chokes, the stream freezes instead of just losing some quality",
  "golive.security.bitrate.label": "Auto-bitrate",
  "golive.security.blackScreen.desc":
    "I'll warn you if the OBS picture stays fully black for over 10 s",
  "golive.security.blackScreen.desc.off":
    "if your capture goes dark, nobody tells you the stream is black",
  "golive.security.blackScreen.label": "Black screen alert",
  "golive.security.brb.desc":
    "if OBS drops, I cut to BE RIGHT BACK and the stream doesn't even blink",
  "golive.security.brb.desc.off":
    "if OBS drops, everyone's staring at a frozen frame",
  "golive.security.brb.label": "BE RIGHT BACK",
  "golive.security.frozen.desc":
    "I'll warn you if the OBS picture stays still for over 20 s",
  "golive.security.frozen.desc.off":
    "if your capture gets stuck, nobody tells you the picture froze",
  "golive.security.frozen.label": "Frozen picture alert",
  "golive.security.loudness.desc": "I level your volume on my own",
  "golive.security.loudness.label": "Audio normalizer",
  "golive.security.silent.desc":
    "I'll warn you if no sound comes out of OBS for over 30 s",
  "golive.security.silent.desc.off":
    "if your mic gets muted on its cable, nobody tells you the stream has no sound",
  "golive.security.silent.label": "No-sound alert",
  "golive.blackScreen.body":
    "The OBS picture has been fully black for over 10 seconds. Check your scene and your game or screen capture — this goes away on its own when the picture comes back.",
  "golive.blackScreen.title": "Your stream is showing a black screen",
  "golive.frozen.body":
    "The OBS picture hasn't moved for over 20 seconds. Check your game or camera capture — this goes away on its own when the picture moves again.",
  "golive.frozen.title": "Your stream picture is frozen",
  "golive.silent.body":
    "No sound has come out of OBS for over 30 seconds. Check your mic (the switch on the cable too) and your game audio — this goes away on its own when the sound comes back.",
  "golive.silent.title": "Your stream has no sound",
  "golive.watch.dismiss": "It's on purpose",
  "golive.signalLost.body":
    "Your viewers are staring at a frozen screen. Check OBS (did it close? did it stop streaming?) — when the signal comes back, I'll pick it up on my own.",
  "golive.signalLost.title":
    "Lost the signal from OBS — your stream has no picture",
  "golive.starting.autoObs":
    "I told OBS to start streaming — if this screen doesn't change, hit {botao} over there.",
  "golive.starting.manualObs":
    "In OBS, click {botao} — Corneta goes live on its own.",
  "golive.starting.connectingTargets": "OBS connected — opening the platforms…",
  "golive.starting.waiting": "Waiting for OBS to connect…",
  "golive.stat.bitrate": "Bitrate",
  "golive.stat.drops": "Drops",
  "golive.stat.fps": "FPS",
  "golive.stat.uptime": "On air",
  "golive.state.brb": "BE RIGHT BACK on air",
  "golive.state.connecting": "Connecting",
  "golive.state.error": "Error",
  "golive.state.idle": "Waiting",
  "golive.state.live": "Live",
  "golive.state.paused": "Paused",
  "golive.state.reconnecting": "Reconnecting",
  "golive.state.signalLost": "No signal from OBS",
  "golive.state.waiting": "Waiting for signal",
  "golive.stop": "Cut the stream",
  "golive.stop.confirm": "Cut for real? (click again)",
  "golive.streamInfo.applied": "Updated your title on {n} platform(s)",
  "golive.streamInfo.apply": "Send it to the platforms",
  "golive.streamInfo.game.placeholder": "Game / category (optional)",
  "golive.streamInfo.game.suggestions": "Matching categories",
  "golive.streamInfo.profile.label": "Profile",
  "golive.streamInfo.profile.locked":
    "You can switch profiles once the stream ends",
  "golive.streamInfo.needTitle": "Type a title first",
  "golive.streamInfo.partial": "{ok}/{total} ok — check the details",
  "golive.streamInfo.signIn": "Sign in →",
  "golive.streamInfo.teaser":
    "Sign in and set the title (and the game) for every platform right here — no Studio, no dashboard.",
  "golive.streamInfo.title": "Stream title",
  "golive.streamInfo.title.placeholder": "Stream title (goes to all of them)",
  // Preserve the leading space when appending this fragment.
  "golive.streamInfo.youtubeAuto.desc":
    " — Corneta creates the broadcast when you hit GO LIVE, so you never open YouTube Studio.",
  "golive.streamInfo.youtubeAuto.title": "YouTube on autopilot",
  "golive.streamInfo.youtubeKids.desc":
    " — YouTube turns the live chat off. Only tick it if the content is made for kids.",
  "golive.streamInfo.youtubeKids.title": "Made for kids",
  "golive.streamInfo.youtubeNote":
    "On YouTube you can only change the {titulo} (not the game).",
  "golive.streamInfo.youtubePrivacy.label": "Who can watch",
  "golive.streamInfo.youtubePrivacy.private": "Private (just you)",
  "golive.streamInfo.youtubePrivacy.public": "Public",
  "golive.streamInfo.youtubePrivacy.unlisted":
    "Unlisted (anyone with the link)",
  "golive.target.openChannel.aria": "Open your {nome} channel",
  "golive.target.openChannel.title": "Open your channel on the platform",
  "golive.target.pause": "Pause",
  "golive.target.pause.title": "Pause this platform",
  "golive.target.platform.confirmed": "{platform} confirms you're live",
  "golive.target.platform.fix": "Fix it now",
  "golive.target.platform.fix.title":
    "Corneta re-encodes this destination until the stream ends. It spends a few seconds in Reconnecting and uses more GPU or CPU.",
  "golive.target.platform.guide.audio":
    "In OBS: Settings → Audio → Sample Rate: 48 kHz, and Settings → Output → Audio Bitrate: 160.",
  "golive.target.platform.guide.bitrate":
    "In OBS: Settings → Output → Video Bitrate (in Advanced mode, Streaming tab → Bitrate). Use the value the platform recommends for your resolution and frame rate.",
  "golive.target.platform.guide.frameRate":
    "In OBS: Settings → Video → Common FPS Values: 30 or 60.",
  "golive.target.platform.guide.keyframes":
    "In OBS: Settings → Output → Output Mode: Advanced → Streaming tab → Keyframe Interval: 2. Advanced mode keeps its own encoder and bitrate: check both.",
  "golive.target.platform.guide.other":
    "In OBS, check Settings → Output and Settings → Video: the platform asked for a settings change.",
  "golive.target.platform.guide.resolution":
    "In OBS: Settings → Video → Output (Scaled) Resolution: 1920x1080 or 1280x720.",
  "golive.target.platform.guide.toggle": "How to avoid it in OBS",
  "golive.target.platform.issue":
    "{platform} confirms you're live but warns: {issue}",
  "golive.target.platform.notLive":
    "{platform} doesn't show you live yet. Check the key and the channel.",
  "golive.target.platform.reencoded":
    "Re-encoded by Corneta until the stream ends.",
  "golive.target.platform.reencodedPending":
    "Re-encoded by Corneta. The platform's warning may take a few minutes to clear.",
  "golive.target.platform.transcoded":
    "Corneta already re-encodes this destination: adjust its preset in Quality.",
  "golive.target.platform.transcoded.open": "Open Quality",
  "golive.target.platform.topic.audio": "audio outside its recommendation",
  "golive.target.platform.topic.bitrateHigh":
    "bitrate above its recommendation",
  "golive.target.platform.topic.bitrateLow": "bitrate below its recommendation",
  "golive.target.platform.topic.frameRate":
    "frame rate outside its recommendation",
  "golive.target.platform.topic.keyframes":
    "keyframe interval outside its recommendation (use 2 s)",
  "golive.target.platform.topic.other": "settings outside its recommendation",
  "golive.target.platform.topic.resolution":
    "resolution outside its recommendation",
  "golive.target.platform.topic.signal": "the signal is weak",
  "golive.target.platform.topic.slowUpload":
    "video is arriving slowly; your connection may be at its limit",
  "golive.target.resume": "Resume",
  "golive.target.resume.title": "Resume this platform",
  "golive.target.retry": "Try again",
  "golive.target.swapKey": "Swap the key →",
  "golive.timer.onAir": "on air",
  "golive.toast.canceled": "Canceled — you never went on air.",
  "golive.toast.live": "You're live! The horn's blowing 📣",
  "golive.toast.marker.failed":
    "Couldn't mark the VOD on {platform} right now. It's in the report.",
  "golive.toast.marker.reconnect":
    "Couldn't mark the VOD on {platform}: reconnect the account in Platforms. It's in the report.",
  "golive.toast.marker.unavailable":
    "Couldn't mark the VOD on {platform}: that only works when the stream is saved to your channel (VODs on). It's in the report.",
  "golive.toast.markerSaved":
    "Dropped a marker 📍 — it'll show up in the report",
  "golive.toast.markerSavedOn":
    "Dropped a marker 📍 — it's in the report and in the VOD on {platforms}",
  "golive.toast.obsPlay": "Told OBS to start streaming — going live…",
  "golive.toast.obsPlayFailed":
    "Couldn't hit play in OBS — go hit Start Streaming over there.",
  "golive.toast.obsPlayFailed.action": "Set up OBS",
  "golive.toast.serverUp": "Server's up! Now just hit play in OBS",
  "golive.obs.openSetup": "Open setup",
  "golive.toast.serverUp.byHand": "Server's up! Now start the stream in {app}",
  "golive.toast.reencoding":
    "{target}: Corneta re-encodes this destination until the stream ends.",
  "golive.toast.startFailed": "Couldn't go live: {erro}",
  "golive.toast.stopped": "Cut! You're off the air 👋",
  "golive.toast.stopped.action": "See the report",
  "golive.toast.uploadTestFailed":
    "Couldn't measure your upload — no internet?",
  "golive.viewers.label": "watching",

  "obs.video.adjusted": "OBS is at {current}, adjusted by Corneta.",
  "obs.video.advancedBitrate":
    "In advanced output mode, Corneta leaves the bitrate alone: check in OBS under Settings → Output that it's at most {kbps} kbps.",
  "obs.video.applied": "Set OBS to {proposal}. You can undo it any time.",
  "obs.video.apply": "Adjust OBS",
  "obs.video.format": "{w}×{h} at {fps} fps",
  "obs.video.formatKbps": "{w}×{h} at {fps} fps and {kbps} kbps",
  "obs.video.ok":
    "OBS sends {current}, which every active destination takes as-is.",
  "obs.video.over":
    "OBS sends {current}. For every active destination to take it without re-encoding, aim for {proposal}.",
  "obs.video.title": "OBS video",
  "obs.video.undo": "Undo",

  "platforms.about.blog.sub": "My blog and my projects.",
  "platforms.about.footer.made":
    "Corneta is free and open source. Made with {heart} and code.",
  "platforms.about.hero.body":
    "I built Corneta to kill a headache of my own: one stream out of OBS goes live on Twitch, YouTube, Kick and the rest all at once — free.",
  "platforms.about.hero.title": "Hi, I'm Petro",
  "platforms.about.legal.privacy": "Privacy policy",
  "platforms.about.legal.terms": "Terms of use",
  "platforms.about.replayTour": "Redo first-time setup",
  "platforms.about.site.sub": "Official site, FAQ and download.",
  "platforms.about.title": "About",
  "platforms.about.version": "Corneta v{version} · multistream",
  "platforms.add": "Add",
  "platforms.chatBridge.ask": "Want {platform} chat here in Corneta too?",
  "platforms.chatBridge.cta": "Set it up",
  "platforms.empty.body":
    "Your horn isn't pointed anywhere yet. Want to add the first platform?",
  "platforms.empty.cta": "Add platform",
  "platforms.empty.title": "So, no platforms yet?",
  "platforms.key.cancelEdit": "Cancel changing the key",
  "platforms.key.change": "Change",
  "platforms.key.fetch": "Fetch from account",
  "platforms.key.fetchTitle":
    "Fetches @{login}'s key from Twitch and stores it in the vault",
  "platforms.key.fetchTitleKick":
    "Fetches your account's key from Kick and stores it in the vault",
  "platforms.key.fetchedToast": "@{login}'s key stored in the vault 🔒",
  "platforms.key.fetchedToastAccount": "Your account's key is in the vault 🔒",
  "platforms.key.hide": "Hide the stream key",
  "platforms.key.pasteSave": "Paste and save",
  "platforms.key.pasteSaveTitle":
    "Pastes from your clipboard and puts it straight into your system credential vault",
  "platforms.key.pastedUrlOnly":
    "That's the server address, not the key — paste the stream key sitting right next to it in the dashboard 🔑",
  "platforms.key.placeholder": "Paste the stream key the platform gave you",
  "platforms.key.remove": "Remove",
  "platforms.key.removeConfirm": "Remove it for real?",
  "platforms.key.removeFailed": "Couldn't remove the stream key — {err}",
  "platforms.key.removed": "Removed your stream key",
  "platforms.key.save": "Save",
  "platforms.key.saveFailed": "Couldn't save the stream key — {err}",
  "platforms.key.saved": "Stream key in your system credential vault",
  "platforms.key.savedToast":
    "Saved your stream key in your system credential vault 🔒",
  "platforms.key.show": "Show the stream key",
  "platforms.key.strippedUrl":
    "That looked like the whole URL — I kept just the stream key 👍",
  "platforms.mesa.art.invite": "Invite",
  "platforms.mesa.art.you": "You",
  "platforms.mesa.cam.off": "No video",
  "platforms.mesa.cam.on": "Camera",
  "platforms.mesa.camOn": "Turned your camera on",
  "platforms.mesa.cameraLabel": "Camera",
  "platforms.mesa.conn.connecting": "connecting…",
  "platforms.mesa.conn.dropped": "dropped",
  "platforms.mesa.conn.left": "left",
  "platforms.mesa.conn.live": "live",
  "platforms.mesa.demoNotice":
    "Demo mode — the real Table only runs in the installed app. Here you can test your camera and click around.",
  "platforms.mesa.deviceDefault": "Default",
  "platforms.mesa.full.body":
    "With straight P2P every camera goes out to everybody — the connection count blows up, and past ~5 your upload is pinned. A server mode (SFU) for big Tables is on the way.",
  "platforms.mesa.full.title": "A full Table eats your upload",
  "platforms.mesa.full.uploadLabel": "your upload",
  "platforms.mesa.full.uploadValue": "maxed out",
  "platforms.mesa.grid.count": "At the Table ({n})",
  "platforms.mesa.grid.self": "{name} (you)",
  "platforms.mesa.guest": "guest",
  "platforms.mesa.guestDefaultName": "Guest",
  "platforms.mesa.hideSelfAria": "Hide my camera in the grid",
  "platforms.mesa.hideSelfLabel": "hide my camera in the grid",
  "platforms.mesa.host.body":
    "You're the host. Corneta makes you an invite — send it to your crew, they come in, and their cameras land straight on your machine.",
  "platforms.mesa.host.cta": "Open the Table",
  "platforms.mesa.host.title": "Create a Table",
  "platforms.mesa.hostDefaultName": "Host",
  "platforms.mesa.invite.body":
    "Send this code to your crew so they can come in. On the same network it connects right away; over the internet, only if your PC can be reached from outside.",
  "platforms.mesa.invite.label": "Invite",
  "platforms.mesa.invite.title": "Your Table invite",
  "platforms.mesa.join.body":
    "Got an invite? Paste it here to join another streamer's Table.",
  "platforms.mesa.join.cta": "Join",
  "platforms.mesa.join.note":
    "For now it works on the same network (or with the host reachable over the internet) — a relay is on the way.",
  "platforms.mesa.join.title": "Join a Table",
  "platforms.mesa.leave": "Leave the Table",
  "platforms.mesa.mic.off": "Muted",
  "platforms.mesa.mic.on": "Mic",
  "platforms.mesa.micLabel": "Microphone",
  "platforms.mesa.muted": "muted",
  "platforms.mesa.nameLabel": "Your name at the Table",
  "platforms.mesa.namePlaceholder": "e.g. Pitrol",
  "platforms.mesa.obs.add": "Add to OBS",
  "platforms.mesa.obs.body":
    "It goes into your current scene as a Browser Source, everybody in a fixed slot. All you do is drag it where you want it.",
  "platforms.mesa.obs.remove": "Take it out of OBS",
  "platforms.mesa.obs.title": "Put the Table in OBS",
  "platforms.mesa.obs.waitTitle":
    "Connecting to the Table… I'll unlock this the second it connects",
  "platforms.mesa.openCam": "Turn on my camera",
  "platforms.mesa.privacy.camera": "Open privacy settings (camera)",
  "platforms.mesa.privacy.mic": "Open privacy settings (microphone)",
  "platforms.mesa.retry": "Try again",
  "platforms.mesa.status.connecting": "connecting…",
  "platforms.mesa.status.error": "went sideways",
  "platforms.mesa.status.idle": "out",
  "platforms.mesa.status.offline": "reconnecting…",
  "platforms.mesa.status.online": "at the Table",
  "platforms.mesa.subtitle":
    "Everybody's webcam comes straight to you over P2P, in high quality — no Discord call, no blurry mosaic. And whoever drops turns into BE RIGHT BACK in their slot, without breaking your scene.",
  "platforms.mesa.title": "Bring your crew to the Table",
  "platforms.mesa.waiting": "Waiting for your crew to come in with the invite…",
  "platforms.mesa.you": "You",
  "platforms.picker.already": "already added",
  "platforms.picker.alreadyCount": "already added ×{n}",
  "platforms.picker.title": "Who gets your stream?",
  "platforms.profile.active": "Active profile",
  "platforms.profile.count": "Platforms in this profile: {n}",
  "platforms.profile.delete": "Delete",
  "platforms.profile.deleteConfirm": "Delete it for real?",
  "platforms.profile.deleteTitle": 'Delete the "{name}" profile',
  "platforms.profile.defaultNew": "Profile {n}",
  "platforms.profile.hint":
    "A profile is a saved set of platforms. Make one for each situation ('Solo Twitch+YT', 'Event with TikTok') and switch with one click.",
  "platforms.profile.label": "Stream profile",
  "platforms.profile.nameAria": "Profile name",
  "platforms.profile.new": "New profile",
  "platforms.profile.rename": "Rename",
  "platforms.profile.renameTitle": "Rename the active profile",
  "platforms.profile.switchTo": 'Switch to "{name}"',
  "platforms.profile.untitled": "Untitled",
  "platforms.subtitle":
    "Pick your platforms, paste each one's stream key, and I'll push your OBS video to all of them at once.",
  "platforms.target.badge.noName": "No name",
  "platforms.target.badge.noUrl": "No URL",
  "platforms.target.badge.pasteKey": "Paste the key",
  "platforms.target.badge.ready": "Ready",
  "platforms.target.badge.urlInvalid": "Bad URL",
  "platforms.target.collapseAria": "Collapse platform",
  "platforms.target.enableAria": "Turn {name} on",
  "platforms.target.expandAria": "Expand platform",
  "platforms.target.getKey": "Get my stream key",
  "platforms.target.nameAria": "Platform name",
  "platforms.reframe.capture": "Grab a frame from OBS",
  "platforms.reframe.cancel": "Cancel",
  "platforms.reframe.center": "Recenter",
  "platforms.reframe.close": "Close",
  "platforms.reframe.crop.aria":
    "Vertical crop — drag it or use the arrow keys (Shift = 10%)",
  "platforms.reframe.hint.live": "Grab a frame from OBS to line it up exactly.",
  "platforms.reframe.hint.offline":
    "💡 Grabbing a frame needs OBS live. Without one, use the grid to line it up.",
  "platforms.reframe.lede":
    "Drag the box to pick which part of your video goes to the **{size}** (vertical).",
  "platforms.reframe.preview": "preview",
  "platforms.reframe.result": "How it'll look",
  "platforms.reframe.save": "Save",
  "platforms.reframe.saved.toast": "Saved your framing.",
  "platforms.reframe.title": "Frame the vertical",
  "platforms.reframe.titleWithTarget": "Frame the vertical · {target}",
  "platforms.reframe.zoom": "Zoom",
  "platforms.reframe.camera.aria":
    "Camera crop — drag it or use the arrow keys (Shift = 10%)",
  "platforms.reframe.layout.aria": "Vertical layout",
  "platforms.reframe.layout.single": "One frame",
  "platforms.reframe.layout.split": "Camera + game",
  "platforms.reframe.lede.split":
    "Drag the green box onto your camera and the yellow one onto the game: in the **{size}**, the camera goes on top and the game below.",
  "platforms.reframe.main.aria":
    "Game crop — drag it or use the arrow keys (Shift = 10%)",
  "platforms.reframe.region.camera": "Camera",
  "platforms.reframe.region.main": "Game",
  "platforms.reframe.split.ratio": "Camera height",
  "platforms.reframe.zoomOf": "Zoom · {region}",
  "platforms.target.feed.badge": "Vertical",
  "platforms.target.feed.copyKey": "Copy vertical key",
  "platforms.target.feed.copyServer": "Copy local RTMP server",
  "platforms.target.feed.key": "Vertical key",
  "platforms.target.feed.label": "Video source",
  "platforms.target.feed.primary": "Crop from main OBS",
  "platforms.target.feed.server": "Local RTMP server",
  "platforms.target.feed.vertical": "Separate vertical canvas",
  "platforms.target.feed.verticalHint":
    "Point Aitum Vertical or a second OBS canvas to this local server and key. Corneta copies the vertical video straight through (0% GPU).",
  "platforms.target.reframe": "Frame the 9:16",
  "platforms.target.reframeTitle":
    "Crops the 9:16 out of your video for this vertical destination",
  "platforms.target.remove": "Remove",
  "platforms.target.reorderAria": "Reorder platform (↑/↓ arrows)",
  "platforms.target.reorderTitle": "Drag it, or use ↑/↓",
  "platforms.target.test.cta": "Test the server",
  "platforms.target.test.ok": "📡 {msg}",
  "platforms.target.test.running": "Testing…",
  "platforms.target.test.title":
    "Checks whether the platform's server answers — it doesn't check your stream key",
  "platforms.target.url.help":
    "— where your video goes; paste the URL the platform's dashboard gave you",
  "platforms.target.url.helpPrefilled":
    "— where your video goes; I filled this one in, only change it if the platform's dashboard shows a different one",
  "platforms.target.url.invalid":
    "That URL won't work — use rtmp:// or rtmps://",
  "platforms.target.url.label": "Server URL",
  "platforms.target.url.placeholder":
    "rtmp://server/app  (rtmp:// or rtmps://)",
  "platforms.target.badge.off": "off",
  "platforms.title": "Platforms",
  "platforms.toast.added": "{platform} is in 📣",
  "platforms.toast.removed": "{name} is out",
  "platforms.toast.undo": "Undo",

  "recorder.toast.diskFull":
    "No room to record — your stream is fine, it just isn't being saved.",
  "recorder.toast.noDir":
    "Couldn't find the recording folder. Your stream is fine, it just isn't being saved.",
  "recorder.toast.resumed":
    "Recording dropped and came back — a little bit is missing.",
  "recorder.toast.gaveUp":
    "Couldn't record after 5 tries — your stream is still going. You can try again.",
  "recorder.toast.retry": "Try again",
  "recorder.toast.retrying": "On it — trying to record again.",
  "recorder.toast.waitingSource":
    "Waiting for video before recording starts. If OBS isn't up yet, that's why.",
  "recorder.toast.failed": "Couldn't record: {error}",
  "recorder.toast.estimatedAnchor":
    "Replay sync might be a few seconds off — you can nudge it in the report.",

  "replay.back10": "Back 10s",
  "replay.chat.empty": "Nobody had said anything yet.",
  "replay.chat.gap": "Chat dropped around here — messages may be missing.",
  "replay.chat.hideDeleted": "hide deleted",
  "replay.chat.showDeleted": "show deleted",
  "replay.chat.scrollAria": "Chat messages synchronized with the replay",
  "replay.chat.title": "Chat",
  "replay.clip.action": "Create clip",
  "replay.clip.cancel": "cancel clip",
  "replay.clip.crossSegment":
    "That range spans two recordings. Pick a stretch inside one of them.",
  "replay.clip.cta": "Cut a clip (mark the start, then the end)",
  "replay.clip.pending": "mark the end",
  "replay.clip.saved": "Clip saved 📣",
  "replay.delete.confirm": "Delete it for real?",
  "replay.delete.cta": "Delete this stream's recording",
  "replay.delete.done": "Deleted the recording — the report is still here.",
  "replay.folder": "Open the recording folder",
  "replay.fwd10": "Forward 10s",
  "replay.fullscreen": "Fullscreen",
  "replay.marker.added": "Moment marked",
  "replay.marker.action": "Mark moment",
  "replay.marker.cta": "Mark this moment",
  "replay.marker.default": "Marked during replay",
  "replay.loading": "Opening the video…",
  "replay.slow": "The video is taking a while to open",
  "replay.slowHint":
    "The report is still available. You can retry opening the video or use another player from the recording folder.",
  "replay.mediaError": "This video could not be played here.",
  "replay.retry": "Try again",
  "replay.prepare.action": "Prepare recording",
  "replay.prepare.suggest": "This recording could open faster",
  "replay.prepare.hint":
    "Prepare the video once for easier playback. This uses the disk and needs temporary space; the original is kept if preparation fails.",
  "replay.prepare.running": "Preparing the recording for playback…",
  "replay.prepare.runningHint":
    "Large videos may take several minutes. You can keep reading the report; the video will reopen when preparation finishes.",
  "replay.prepare.failed": "Recording preparation did not finish",
  "replay.prepare.space":
    "There is not enough disk space for a temporary copy. Free up space before trying again.",
  "replay.prepare.spaceDetails":
    "Required: {required} GiB · Available: {available} GiB",
  "replay.prepare.statusUnavailable": "Could not check video preparation",
  "replay.prepare.statusHint":
    "Playback may still work. Try again to check the recording's status.",
  "replay.prepare.invalidFile":
    "This video's structure could not be recognized. Open the folder and check the file in another player.",
  "replay.prepare.unreadable":
    "The video could not be accessed. Check that the disk is connected and the file can be opened.",
  "replay.prepare.spaceUnavailable":
    "Free space could not be checked. Make sure the disk is accessible before trying again.",
  "replay.prepare.busy":
    "The recording is still in use or another recording is being prepared. Wait and try again.",
  "replay.prepare.sourceChanged":
    "The file changed during preparation. Check whether it is still being recorded or modified, then try again later.",
  "replay.prepare.interrupted":
    "Preparation was interrupted. The original video was kept; you can try preparing it again.",
  "replay.diagnostics": "Loading details",
  "replay.diagnostics.metadata": "Metadata: {ms} ms",
  "replay.diagnostics.frame": "First presented frame: {ms} ms",
  "replay.diagnostics.noFrame": "No first-frame confirmation after {ms} ms.",
  "replay.diagnostics.transport":
    "File read: {read} MiB of {total} GiB · {ranges} of {requests} requests used ranges",
  "replay.diagnostics.buffer":
    "Largest per-request buffer: {size} KiB. This is not the player's total memory usage.",
  "replay.diagnostics.local":
    "Local data for this opening, not sent automatically.",
  "replay.diagnostics.processMemory":
    "Native process memory in this sample: {size} MiB. Includes other Corneta functions, not the player's processes.",
  "replay.missing": "This recording's file isn't on disk anymore.",
  "replay.mute": "Mute",
  "replay.offset.label": "Sync nudge",
  "replay.offset.open": "video out of sync?",
  "replay.offset.reset": "reset",
  "replay.rate.aria": "Speed",
  "replay.scrub.aria": "Replay timeline",
  "replay.pause": "Pause replay",
  "replay.play": "Play replay",
  "replay.seek.cta": "See this moment in the video",
  "replay.seek.notRecorded": "Didn't record that moment.",
  "replay.shortcuts":
    "Space plays/pauses · ← → jump 10s (Shift for 1min) · , and . step frame by frame",
  "replay.stage.aria": "Replay player; press Space to play or pause",
  "replay.title": "Stream replay",
  "replay.unmute": "Unmute",
  "replay.volume": "Volume",
  "replay.warn.codec":
    "This recording is in a format the player can't play. Open it from the folder.",
  "replay.warn.enhancedCodec":
    "This recording is in {codec} (Enhanced RTMP), which the player here doesn't play yet. The file is intact — open the folder to watch it in VLC or MPV.",
  "replay.warn.estimated":
    "I estimated the sync — if the video is off from the chart, use the nudge.",
  "replay.warn.segments":
    "This stream has {n} recording pieces (recording dropped and came back).",
  "replay.warn.truncated": "Recording stopped before the stream ended.",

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
  "reports.clips.progress.working": "Cutting {done} of {total}: {name}",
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
  "reports.clips.start": "Choose folder and export",
  "reports.clips.summary.count.one": "1 clip ready to cut",
  "reports.clips.summary.count.other": "{count} clips ready to cut",
  "reports.clips.summary.empty": "Pick at least one moment above.",
  "reports.clips.summary.estimate": "Total {dur} · ~{mb} MB",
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
  // Filename stems must not contain spaces or path separators; exporters append the date.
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
    "Times count from when the stream started — find that minute in the VOD to cut your clip.",
  "reports.highlights.more.one": "Show 1 more moment",
  "reports.highlights.more.other": "Show {count} more moments",
  "reports.highlights.title": "Highlights (worth clipping)",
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
  "reports.recap.previewAria": "Stream recap preview",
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

  "settings.language.title": "Language",
  "settings.language.desc":
    "On automatic, Corneta follows your system language. Switching takes effect right away, no restart.",
  "settings.language.auto": "Automatic",
  "settings.appearance.lightTheme.title": "Light theme",
  "settings.appearance.lightTheme.toggle": "Light theme",
  "settings.appearance.title": "Appearance",
  "settings.brb.slate.custom": "Pick a file of mine",
  "settings.brb.slate.default": "Use Corneta's default",
  "settings.brb.slate.label": "Your “BE RIGHT BACK” screen",
  "settings.brb.slate.note":
    "{current} — goes on air when the signal drops. Video loops and can have sound.",
  "settings.brb.slate.preview.alt": "Preview of the BE RIGHT BACK screen",
  "settings.brb.slate.toast.default": "Put Corneta's default screen back",
  "settings.brb.slate.toast.defaultError":
    "Couldn't go back to the default screen — {error}",
  "settings.brb.slate.toast.fileError": "Couldn't use that file — {error}",
  "settings.brb.slate.toast.updated": "Updated your BE RIGHT BACK screen",
  "settings.brb.slate.using.default": "Using: Corneta's default screen",
  "settings.brb.slate.using.image": "Using: {file} (image)",
  "settings.brb.slate.using.image.fallback": "the image you picked",
  "settings.brb.slate.using.video": "Using: {file} (video, with sound)",
  "settings.brb.slate.using.video.fallback": "the video you picked",
  "settings.data.backup.desc":
    "Saves your settings to a file. Your stream keys stay in your system credential vault and don't go with it. Importing replaces the settings you have now.",
  "settings.data.backup.export": "Export",
  "settings.data.backup.import": "Import",
  "settings.data.backup.import.cancel": "Cancel",
  "settings.data.backup.import.choose": "Choose backup file",
  "settings.data.backup.import.confirm": "Replace your current settings?",
  "settings.data.backup.title": "Settings backup",
  "settings.data.logs.desc":
    "Export a structured technical summary for support — without logs, names, paths or credentials — or open logs separately on this PC.",
  "settings.data.logs.export": "Export diagnostics",
  "settings.data.logs.export.error": "Couldn't export diagnostics.",
  "settings.data.logs.open": "Open logs",
  "settings.data.logs.title": "Logs",
  "settings.data.title": "Data & diagnostics",
  "settings.telemetry.buildDisabled":
    "Collection is disabled in this build; your choice stays saved for a configured version.",
  "settings.telemetry.crashes.desc":
    "On without a previous choice. Reports failures with your data scrubbed out and no logs attached.",
  "settings.telemetry.deletion.cta": "How to request deletion",
  "settings.telemetry.deletion.desc":
    "With both options off, copy the ID above and use the channel listed in the policy to delete data already sent.",
  "settings.telemetry.explainer":
    "Usage data is sent only if you enable it. Crash reports start on without a previous choice; you can turn them off. Your previous choices are kept. PostHog receives only pseudonymized technical data from the catalog, with planned retention of up to 90 days. Turning collection off stops new sends but does not delete data already received.",
  "settings.telemetry.id": "Telemetry ID",
  "settings.telemetry.id.pending":
    "No telemetry ID is available in this session.",
  "settings.telemetry.loading": "Reading your telemetry choices…",
  "settings.telemetry.privacy": "Privacy policy and collected data",
  "settings.telemetry.regenerate.confirm": "Change the ID now?",
  "settings.telemetry.regenerate.cta": "Use another ID",
  "settings.telemetry.regenerate.error": "Couldn't change the ID.",
  "settings.telemetry.regenerate.ok":
    "Previous ID unlinked. A new one will be created if you enable telemetry again.",
  "settings.telemetry.saveError":
    "Couldn't save your choice. Check the options and try again.",
  "settings.telemetry.saved": "Saved your choice.",
  "settings.telemetry.unavailable":
    "Telemetry isn't working in this version of Corneta — I didn't send anything.",
  "settings.telemetry.usage.desc":
    "Only if you enable it: future stages and outcomes in categories, without text or stream content.",
  // Navigation labels must match screen titles and cross-screen references.
  "sidebar.about": "About",
  "sidebar.live.title": "Open the live panel",
  "sidebar.nav.chat.hint": "every chat in one place",
  "sidebar.nav.chat.label": "Chat",
  "sidebar.nav.encoding.hint": "picture vs PC load",
  "sidebar.nav.encoding.label": "Quality",
  "sidebar.nav.golive.hint": "puts it all on air",
  "sidebar.nav.golive.label": "Live",
  "sidebar.nav.mesa.hint": "co-stream with your crew",
  "sidebar.nav.mesa.label": "Table",
  "sidebar.nav.platforms.hint": "where your stream lands",
  "sidebar.nav.platforms.label": "Platforms",
  "sidebar.nav.reports.hint": "how the stream went",
  "sidebar.nav.reports.label": "Reports",
  "sidebar.new": "new",
  "sidebar.settings": "Settings",
  "sidebar.start.title": "Go to Live and get started",
  "sidebar.state.error": "Error",
  "sidebar.state.live": "On air",
  "sidebar.state.connectingTargets": "Connecting to the platforms",
  "sidebar.state.starting": "Waiting on OBS",
  "sidebar.state.stopped": "Off air",
  "sidebar.viewers": "watching",
  "settings.header.subtitle":
    "How Corneta talks to OBS and how it behaves on air.",
  "settings.header.title": "Settings",
  "settings.hotkey.capture.idle": "set a hotkey",
  "settings.hotkey.capture.unsupported":
    "that key cannot be used as a hotkey — try another",
  "settings.hotkey.capture.needsModifier": "needs Ctrl, Alt or Shift with it",
  "settings.hotkey.capture.prompt":
    "press Ctrl, Alt or Shift + a key… (Esc cancels)",
  "settings.hotkey.clear": "Clear",
  "settings.hotkey.brb": "BE RIGHT BACK / I'm back",
  "settings.hotkey.desc":
    "They work from anywhere, even over a full-screen game or with Corneta in the tray. Mark moment and BE RIGHT BACK only act while you're live.",
  "settings.hotkey.desktop.desc":
    "On Wayland, your desktop assigns the shortcuts. Enable them to choose keys for Corneta.",
  "settings.hotkey.desktop.enable": "Enable desktop shortcuts",
  "settings.hotkey.desktop.configure": "Change desktop shortcuts",
  "settings.hotkey.desktop.disable": "Disable desktop shortcuts",
  "settings.hotkey.desktop.systemSettings":
    "To change the keys, open your desktop’s keyboard shortcut settings.",
  "settings.hotkey.desktop.manual": "Set up shortcuts manually",
  "settings.hotkey.desktop.manualHelp":
    "Add these commands in your desktop’s custom keyboard shortcuts and keep Corneta open. If you use an AppImage, replace corneta with its file path.",
  "settings.hotkey.live": "Start or stop the stream",
  "settings.hotkey.markMoment": "Mark moment",
  "settings.hotkey.title": "Global hotkeys",
  "settings.hotkey.toast.inUse":
    "That hotkey is already in use — choose another combination.",
  "settings.hotkey.toast.invalid":
    "That combination is not valid — choose another key with Ctrl, Alt or Shift.",
  "settings.hotkey.toast.registerFailed":
    "Couldn't activate that hotkey — try another combination.",
  "settings.hotkey.toast.unavailable":
    "Global hotkeys are unavailable in this desktop session.",
  "settings.hotkey.toast.unregisterFailed":
    "Couldn't remove the previous hotkey — try again before changing it.",
  "settings.hotkey.toast.cleanupFailed":
    "Couldn't safely finish changing the hotkey — restart Corneta before setting another one.",
  "settings.loading.body": "Pulling up your settings.",
  "settings.loading.title": "Loading…",
  "settings.loudness.target.label": "Volume target",
  "settings.loudness.target.minus14": "-14 · default (Twitch/YT)",
  "settings.loudness.target.minus16": "-16 · softer",
  "settings.loudness.target.minus18": "-18 · podcast/voice",
  "settings.obs.advanced.desc":
    "Only touch this if another program is already using the default port (1935). Change it here, change it in OBS too.",
  "settings.obs.test.saveFailed":
    "Couldn't save the settings. The connection was not checked with these values. Edit the field and try again.",
  "settings.obs.test.settingsChanged":
    "The settings changed while configuring OBS. Check the fields and try again.",
  "settings.obs.advanced.field.app": "Application (app)",
  "settings.obs.advanced.field.host": "Host",
  "settings.obs.advanced.field.localKey": "Local key",
  "settings.obs.advanced.field.port": "Port",
  "settings.obs.advanced.port.invalid": "Port goes from 1 to 65535.",
  "settings.obs.advanced.trigger": "Advanced — change the local address",
  "settings.obs.autoconfig.desc":
    "For the {button} button (on the Live screen) to work, turn the WebSocket server on in OBS, under {path}. If there's a password, paste it here.",
  "settings.obs.autoconfig.desc.button": "“Set it up for me”",
  "settings.obs.autoconfig.desc.path": "Tools → WebSocket Server Settings",
  "settings.obs.autoconfig.title": "OBS — auto setup",
  "settings.obs.autostart.desc":
    "When you hit GO LIVE, Corneta tells OBS to start streaming too.",
  "settings.obs.autostart.title": "Start OBS too",
  "settings.obs.autostart.toggle": "Start OBS too",
  "settings.obs.ingest.desc":
    "The local address where OBS hands your video over. The {key} below is only between OBS and Corneta — it's not your platform stream key, which stays in your system credential vault.",
  "settings.obs.ingest.desc.key": "key",
  "settings.obs.ingest.liveLock":
    "You're live — I locked this address so I don't drop OBS in the middle of your stream.",
  "settings.obs.ingest.title": "Address for OBS",
  "settings.obs.password.desc":
    "The password shows up in that same OBS window, behind the “Show Connect Info” button. If “Enable Authentication” is unchecked there, leave this empty.",
  "settings.obs.password.placeholder": "(optional)",
  "settings.obs.password.title": "WebSocket password",
  // This is the local ingest key, not the destination platform's stream key.
  "settings.obs.paste.field.key": "Key",
  "settings.obs.paste.field.server": "Server",
  "settings.obs.paste.label": "Paste into OBS",
  "settings.obs.test.authFail":
    "Couldn't get in — check the WebSocket password in OBS (the “Show Connect Info” button).",
  "settings.obs.test.button": "Test connection",
  "settings.obs.test.notFound":
    "Couldn't find OBS — is it open? Is the WebSocket server on under Tools → WebSocket Server Settings?",
  "settings.obs.test.ok": "Connected",
  "settings.obs.test.okDetail": "Connected · {width}×{height} · {fps}fps",
  "settings.obs.test.wrongTarget":
    "Connected, but OBS isn't pointing at Corneta — hit “Set it up for me” on the Live screen.",
  "settings.safety.bitrate.desc":
    "Internet choking? Corneta drops the video quality for a while instead of letting the stream stutter or die, and brings it back up when your upload steadies.",
  "settings.safety.bitrate.title":
    "Hold the stream up when your internet chokes (auto-bitrate)",
  "settings.safety.blackScreen.desc":
    "If the picture coming out of OBS stays fully black for over 10 s — a game capture that went dark, an empty scene — Corneta warns you here and with a desktop notification. A very dark game can set off a false alarm, so it starts off.",
  "settings.safety.blackScreen.title": "Black screen alert",
  "settings.safety.brb.desc":
    "If OBS drops mid-stream, the “BE RIGHT BACK” screen goes on air without dropping the platforms — from the viewer's side the stream doesn't even blink, and it comes back on its own when the signal returns.",
  "settings.safety.brb.title": "Drop protection (BE RIGHT BACK)",
  "settings.safety.desc":
    "What holds your stream up when OBS drops or your internet chokes.",
  "settings.safety.frozen.desc":
    "If the picture coming out of OBS stays still for over 20 s — a game capture stuck after Alt+Tab, a camera that froze — Corneta warns you here and with a desktop notification. A “starting soon” screen sits still too, so it starts off.",
  "settings.safety.frozen.title": "Frozen picture alert",
  "settings.safety.loudness.desc":
    "Corneta evens out your audio before it goes out — no “can't hear you” from chat, no blown-out ears when you switch scenes. If you already normalize in OBS, leave this off so the two don't fight.",
  "settings.safety.loudness.title": "Audio normalizer",
  "settings.safety.silent.desc":
    "If no sound at all comes out of OBS for over 30 s — a headset muted on its cable, the wrong mic picked in system settings — Corneta warns you here and with a desktop notification. Going quiet for a while behind a noise gate can set off a false alarm, so it starts off.",
  "settings.safety.silent.title": "No-sound alert",
  "settings.safety.state.armed": "Armed",
  "settings.safety.state.off": "off",
  "settings.safety.title": "Safety nets",
  "settings.system.autostart.desc":
    "Opens Corneta on its own when you turn the PC on.",
  "settings.system.autostart.title": "Open at login",
  "settings.system.autostart.toggle": "Open at login",
  "settings.system.title": "System",
  "settings.system.tray.desc":
    "Closing the window hides Corneta next to the clock (the stream keeps going). To quit for good, use the tray menu.",
  "settings.system.tray.title": "Minimize to the tray on close",
  "settings.system.tray.toggle": "Minimize to the tray",
  "settings.record.chat.hint":
    "Saves who said what, so you can replay chat alongside the video. Stays on your computer — Corneta never gets a copy.",
  "settings.record.chat.label": "Record chat",
  "settings.record.desc":
    "Keep the stream on your computer and replay it later with the charts running alongside, in the report.",
  "settings.record.dir.default": "Corneta's default folder",
  "settings.record.dir.error.kept":
    "{path} won't work — I'm still recording to the folder you had.",
  "settings.record.dir.error.missing":
    "I couldn't find that folder — pick another one.",
  "settings.record.dir.error.notDir":
    "That isn't a folder — point me at a folder.",
  "settings.record.dir.error.readonly":
    "I can't write to that folder — pick another one or allow access in system settings.",
  "settings.record.dir.free": "{size} GB free — about {hours} h of streaming",
  "settings.record.dir.label": "Save to",
  "settings.record.dir.open": "Open folder",
  "settings.record.dir.pick": "Choose folder",
  "settings.record.dir.reset": "use the default",
  "settings.record.group.space": "Disk space",
  "settings.record.keep.hint":
    "Past this, Corneta deletes the oldest recordings. The reports stay.",
  "settings.record.keep.hours": "≈{hours} h of streaming",
  "settings.record.keep.label": "Keep up to",
  "settings.record.keep.over":
    "The limit is bigger than the free space — the disk fills up before Corneta deletes anything.",
  "settings.record.privacy":
    "Everything stays on your computer: no recording is uploaded anywhere. If you record chat, those messages are your responsibility.",
  "settings.record.test.busy": "Testing…",
  "settings.record.test.cta": "Test recording",
  "settings.record.test.fail": "Couldn't finish the test — {error}",
  "settings.record.test.hint":
    "Records 5 seconds and plays it back. Worth doing before your first stream.",
  "settings.record.test.modal": "Recording test",
  "settings.record.test.modal.body":
    "If you can see and hear this, recording works on this machine: the folder accepts writes and the player plays the file.",
  "settings.record.test.ok": "Recording works 📣",
  "settings.record.title": "Record the stream",
  "settings.record.video.hint":
    "Saves what went out, without the weight (no re-encoding). Uses about {gb} GB per hour at your current bitrate.",
  "settings.record.video.label": "Record video",
  "settings.record.warn.longPath":
    "That path is quite long — try a shorter folder name.",
  "settings.record.warn.network":
    "Network or removable drive: if it disappears mid-stream, recording stops (your stream doesn't).",
  "settings.tab.general": "General",
  "settings.tab.obs": "OBS",
  "settings.tab.safety": "Safety nets",
  "settings.toast.export.error": "Couldn't export your settings — {error}",
  "settings.toast.export.ok": "Exported your settings",
  "settings.toast.import.error": "Couldn't import that file — {error}",
  "settings.toast.import.ok":
    "Imported your settings — I kept the old ones in a backup.",

  "chat.markMoment": "Mark",
  "chat.markMoment.title": "Mark moment in stream",
  "encoding.ruler.badge.cpu": "CPU",
  "encoding.ruler.badge.gpu": "1 GPU session",
  "encoding.ruler.badge.zeroGpu": "0% GPU",
  "encoding.ruler.fit.bad": "{used} / {total} Mbps · Over upload",
  "encoding.ruler.fit.ok": "{used} / {total} Mbps · Safe headroom",
  "encoding.ruler.fit.warn": "{used} / {total} Mbps · Near limit",
  "encoding.ruler.measured": "measured: {mbps} Mbps",
  "encoding.ruler.route.copy": "Direct OBS copy · {mbps} Mbps",
  "encoding.ruler.route.transcode": "{size} · {mbps} Mbps",
  "encoding.ruler.safeLine": "Safe margin ({mbps} Mbps)",
  "encoding.ruler.title": "Upload budget",
  "encoding.ruler.unmeasuredTotal": "Estimated total: {used} Mbps",
  "golive.destinations.fix": "Fix",
  "golive.destinations.format.landscape": "16:9",
  "golive.destinations.format.split": "9:16 Split",
  "golive.destinations.format.vertical": "9:16",
  "golive.destinations.profile": "Profile: {name}",
  "golive.destinations.toggleAria": "Include {name} in this stream",
  "golive.readiness.details": "Details",
  "golive.readiness.recOn": "MP4 recording",
  "golive.route.copy": "Copy",
  "golive.route.gpu": "GPU",
  "golive.route.vertical": "9:16",
  "golive.stability.aria": "Bitrate stability",
  "golive.verticalIngest.waiting":
    "Landscape destinations are streaming normally, but the vertical feed (key {key}) hasn't arrived from OBS yet. Start the vertical output there to bring vertical destinations live.",
  "golive.vitals.rec": "REC",
  "golive.vitals.upload": "Upload",
  "platforms.reframe.safeZones.bottom": "Mobile chat & caption",
  "platforms.reframe.safeZones.hint":
    "Shows where TikTok, Shorts, and Reels buttons and captions sit",
  "platforms.reframe.safeZones.label": "Safe zones",
  "platforms.reframe.safeZones.live": "LIVE",
  "platforms.target.frame.landscape": "16:9 landscape output",
  "platforms.target.frame.portrait": "9:16 portrait output",
  "platforms.target.frame.split": "9:16 split portrait crop (camera + screen)",
  "reports.clips.timeline.label": "Cut map across recording ({dur})",
  "reports.clips.timeline.merged": "Merged moments",
  "reports.clips.timeline.single": "Single clip",
  "reports.list.deltaHint": "Average viewers compared with your recent streams",
  "reports.list.moments.one": "1 moment",
  "reports.list.moments.other": "{count} moments",
  "settings.record.space.freeLegend": "Free: {gb} GB",
  "settings.record.space.limit": "Limit: {gb} GB",
  "settings.safety.overview.bitrate": "Auto-bitrate",
  "settings.safety.overview.blackScreen": "Black screen",
  "settings.safety.overview.brb": "BRB screen",
  "settings.safety.overview.count": "{armed} of {total} armed",
  "settings.safety.overview.frozen": "Frozen frame",
  "settings.safety.overview.loudness": "Audio loudness",
  "settings.safety.overview.silent": "Silent stream",
  "settings.safety.overview.title": "Stream shield",
  "sidebar.pending.count.one": "1 left",
  "sidebar.pending.count.other": "{count} left",
  "sidebar.quick.back": "Resume",
  "sidebar.quick.brb": "BRB",
  "sidebar.quick.mark": "Moment",
  "sidebar.quick.rec": "REC",

  "shell.win.closeTray": "Close — Corneta stays by the clock",
};
