# Changelog

Notable changes to Corneta, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/). The
[release notes](https://github.com/pitroldev/corneta/releases) carry the same changes
in English and Portuguese, with the installers.

## [Unreleased]

### Added

- **Your phone as a wireless camera:** in **Settings → Phone**, turn on **Use your phone as a camera**, scan the QR code and press **Add to OBS**. The phone's picture shows up in a corner of the open scene, for your hands, a pet or the kitchen. It goes straight from the phone to your computer over your own Wi-Fi, without an app to install, an account or a watermark. The phone can switch cameras, zoom, turn on its light, rotate the picture and dim its screen.

## [0.21.0] - 2026-12-29

Version 0.20.1 was never published; its changes, listed below, are included in this one.

### Added

- **Spanish:** the app, the chat overlay, the phone Deck, the site, the guides and the help center also speak Spanish. Corneta opens in Spanish on a system in Spanish, and **Settings → Language and display** changes the language right away.
- **Chat over the game:** **Game mode** puts the chat window over your game with no background, and clicks go to the game. **Ctrl+Alt+H** turns it on and off, and **Ctrl+Alt+Y** moves the chat to the next corner of the screen. Both can be changed or cleared in Settings. On Windows the game needs a borderless window, and viewers do not see the chat. On macOS and Linux, capture only the game in OBS, because a capture of the whole screen shows the chat. On Linux it works on X11 and on Wayland desktops. GNOME only lets a window stay over a game through X11, so there Corneta asks to reopen the first time.
- **Overlays that look like your channel:** give the chat, alerts, highlights and counters the colors, font and style of your stream. Start from one of 61 ready-made styles or from your logo's colors and change whatever you want: 179 options cover 119 fonts or any font on your computer, message shapes, borders, shadows, gradients, patterns, a background picture of yours, decorations such as crowns, cat ears and Christmas lights, names, avatars and badges. The preview shows what OBS will show, and a search finds any option. Each overlay follows the chat or gets a look of its own, and looks can be saved, undone and passed on with a code.
- **Overlays that move:** 31 ways to come in and 22 to leave, movements for names, letters, emotes, icons, numbers, backgrounds and borders, and 19 effects that fill the screen, from confetti to coins. Each one plays under the mouse before you choose it.
- **Alerts your way:** for each kind of alert, choose the text, emoji, style, color, size, entrance, effect, time on screen, smallest amount and one of 35 sounds, or use your own picture, GIF, video or sound. Large amounts can look and sound different.
- **Your own HTML and CSS:** adjust any style with CSS, or draw the chat, alerts, highlights and counters yourself with HTML, CSS and JavaScript. The new **Code** section has ready-made templates and recipes, shows the result while you type and points at the line with a mistake. Nothing changes in OBS until you press **Apply to OBS**.
- **Streamlabs themes:** paste the HTML, CSS, JS and custom fields of a Chat Box or Alert Box theme, or open its files, and it draws the chat or the alerts of every platform. The theme's custom fields become controls.
- The chat overlay can leave out bots and the people you choose.
- **Counter on stream:** count deaths, wins or anything else with a new local Browser Source. Change the number in Corneta, on the phone Deck or with a hotkey. It is kept for the next stream.
- **Chats shown on stream:** choose which chats the OBS overlay shows. You still read all of them in Corneta.
- **Join a platform mid-stream:** a destination left out when you went live can enter with **Join now**, without dropping the others.
- **Month and year recap:** **Reports** adds up every platform for each month and year, with hours on air, the biggest crowd and the game that drew it, plus an image ready to post.
- **Streams you keep:** Corneta warns you before a report or recording goes away and lets you keep it for good. Every stream that leaves the last 50 reports keeps its summary, and the list can be searched by title and game.
- **Title, tags and cover for each platform:** keep one general title and change it only where you want. Twitch and Kick take tags, and YouTube takes a title and a cover of its own.
- **Back to the same YouTube live:** when a live drops, Corneta shows that it is still open on YouTube and how many people are waiting. **Go back to it** goes on in the same video. You can also start another one or end it. Going live again within an hour goes back by itself, and after that hour Corneta ends it.
- **A crop for each OBS scene:** the vertical version can frame each scene in its own way, and it changes together with the scene during the stream. It needs OBS connected to Corneta.
- **Category that follows the game:** when OBS captures one window, or one app on macOS, Corneta notices the game and offers to change the category on Twitch and Kick. Nothing changes until you accept. On Linux, where a capture may not say what it shows, Corneta goes by the Steam game that is running.
- **Instagram without the key:** a professional account linked to a Facebook Page signs in once, and its live opens and ends together with the others. Instagram usually allows up to an hour per live. The sign-in appears once Meta approves it for Corneta.
- **Bigger text:** three sizes in **Settings → Language and display**, or **Ctrl** and **+** on any screen (**⌘** and **+** on macOS). The whole app grows together, and a small window grows only as far as everything still fits.
- **How it went, right where it ended:** when a stream of a minute or more ends, the Live screen shows its time on air, its numbers next to what is usual on your channel, and the audience with up to three best moments. One button cuts those moments and another makes the image to post. The summary stays until you start another stream or ask for one.
- **Titles you already used:** the title field lists the ones from earlier streams, with the game, the day and the peak of each. Choosing one fills in the game too.
- **A picture to post with your name:** the image of a stream shows your channel, the title and a photo of the moment, taken from the recording, with the numbers you pick. It comes in the color you choose and in three formats: feed, story and square.
- **One look for what viewers see:** pick a color, the letters and a name once, in **Overlays → Your look**, and the chat on screen, the pause screen and the images to post change together. Each of the three can also be different.
- **Try a style without viewers seeing it:** during a stream, what you change in **Overlays** shows only in your preview until you press **Put it on air**. If you prefer, it can still go straight to the stream.
- **Undo what you delete:** a stream, a recording, a platform, a profile, a chat channel, an alert source, a counter, a title or a saved style goes with one click, and for ten seconds **Undo** brings it back as it was. Files only leave the disk after that, and a quick second click in the same place deletes nothing else. Corneta still asks first about what cannot be undone, such as cutting a live.
- **Tell us from the app:** **About** has a button to say what broke or what is missing. It continues on GitHub with your words and a short technical summary already in place, and you can read that summary first. The text can also be copied.
- **Shortcuts you can see:** hold **Alt** (**⌥** on macOS) and each button shows its key. **Shortcuts**, in the menu, lists them all and lets you choose each one right there.
- Repeated questions can be read aloud on macOS, with a voice from the system, and on Linux, with the `espeak-ng` package.
- On Linux, Corneta finds and opens OBS installed as a snap. When OBS comes without the Browser source, as in the Ubuntu and Debian packages, Corneta explains which one to install for alerts and chat on screen.

### Changed

- **The first question is where you stream:** mark your platforms, or your own RTMP server, and the next step asks only for what each one needs. When you redo the setup, a platform you unmark is turned off and keeps its key.
- **Everything to go live on one screen:** the Live screen shows OBS, internet, protections, title, game and one line per platform, and each thing that is missing is solved right there. An error appears beside the button you pressed.
- **Corneta opens OBS for you:** with OBS closed, **GO LIVE** opens it and waits for the picture. If OBS points somewhere else, Corneta does not start it and offers to fix that first.
- **One line per platform on air:** how it goes, who is watching and a **⋯** menu with the rest. The chat stays beside the platforms at any window size, and yellow and red only show while something is happening.
- **A pause you do not forget:** while the pause screen is on, the menu turns yellow on every screen, with the time away and the button to come back. The Live screen shows what viewers see and says that your microphone is off only for the platforms that already show the pause.
- **Everything in sight in a big window:** with room for it, the Live screen keeps the alerts and the questions beside a wider chat the whole time.
- **Notices out of the way:** they appear in the title bar, one line each, and no longer cover the chat.
- **More messages in the chat:** the default window shows 15 or more instead of about 6. Platforms, search, questions and alerts share one line above them, each platform shows its audience and hides with a click, and clearing the chat can be undone.
- **More chat in the floating window:** alerts arrive in the middle of the messages. To see the chat and the alerts at the same time, as before, turn on **Alerts in their own panel**.
- **Overlays in the menu:** see the scene as your viewers will, pick a style and the color of your channel, and turn each overlay on or off without touching OBS.
- **Platforms with one button for what is missing:** each line says what it needs, and only the line you open shows its settings.
- **Quality compares the three modes:** for each platform it says how the picture arrives, and for each mode what it takes from your PC and your internet. It also says which mode is the best for your setup. The answer comes from the size, bitrate, encoder and preset that OBS uses, with scores measured on eight games, and Corneta says so when it cannot know. Platforms you have not connected yet stay out of the count. With none connected, it says how the stream will be.
- **Smart** also reads the bitrate of OBS in Advanced output mode and while OBS is closed, so it converts only the platforms that need it.
- **Reports with the title first:** the latest stream shows its numbers next to what is usual on your channel, and the search also finds a platform or a date. A report fits the numbers, the audience and the moments on one screen. Pick a moment and the chart goes there, and so does the recording.
- **Clips by dragging the ends:** a clip opens as a strip of pictures with an end to drag on each side, and the video shows where it starts and where it stops. Choose wide or vertical right there, and Corneta looks for your camera. The clip starts and stops right where you chose, instead of a few seconds early. Only clips saved while you are live, longer than 10 minutes or from an HDR recording may start a little early and stop a moment late, and Corneta tells you when that happens. Several clips at once show each one with its picture and its own length.
- **Settings by topic:** one topic at a time, with a search that finds any option.
- **Protections are one list,** with the same names in Settings, on the Live screen and on the phone.
- **An open dialog leaves the window alone:** it opens below the title bar, so you can still move, minimize and close Corneta.
- **Room in small windows:** below 1024×720 the menu shrinks to icons, and the chat stays in sight down to 920×600.
- **Alt+1** to **Alt+8** follow the new menu: 4 is Platforms, 5 is Overlays, 6 is Quality, 7 is Settings and 8 is About.
- Notices use fewer technical words: they say that the picture may freeze or that another streaming app is open, instead of talking about keyframes and port 1935.
- Changes to the overlays reach OBS by themselves, without a new address or a refresh. Sources added before this version keep the position, size and time written in their address. Corneta shows which ones, and **Update in OBS** changes them where they are, whatever their name.
- Lives keep going when a game or a shader compilation uses the whole CPU, instead of falling behind or switching to the pause screen. On Windows, Corneta and the programs that carry the stream run one priority step above normal while you are live.
- On Linux, NVIDIA cards also resize converted destinations, which takes less CPU. Those destinations no longer fail once and start again at the beginning of every live.
- Going live is quicker. Corneta is ready for OBS about two seconds sooner, and the first picture reaches your destinations about four seconds sooner after that, or up to six for vertical and shared versions. The picture also returns about a second sooner after the pause screen.
- Converted versions keep picture and sound closer together at 30 fps.
- Vertical versions with a separate camera area use less CPU on NVIDIA cards.
- Corneta stops drawing its window while it is minimized or in the tray, and rests its animations while you use another program.
- The Instagram guide shows where to click, one step at a time, and during the stream Corneta reminds you that nobody sees it until you press **Go live** on Instagram.
- When Corneta gives up on a stream because of an error, the automatic YouTube broadcast stays open for you to go back to it, instead of ending.
- When a live falls because of an error, the message says that it fell and what to do about it, instead of treating it as one that never started.
- When a sign-in fails, the reason stays under its button.
- The recording space limit is applied when you go live and no longer when Corneta opens, so nothing is deleted before the warning.
- **Help and guides you can follow by the pictures:** every article was redone for this version and 28 are new, in the three languages, with drawings that explain the idea, the app's real screens with numbers on what to press, and the technical words in plain language. Help and Guides are organized by topic, and the search understands whole sentences.

### Fixed

- Signing out of Kick ends Corneta's access on Kick too. Since 17 December, Kick refused the request and the access stayed open there.
- **About** no longer says that Corneta is up to date when it could not check. It says so and tries again.
- An account signed in from **Platforms** appears in **Chat settings → Account** even without a chat channel, so you can sign out of it.
- Signing in to two platforms at the same time gets both ready. The first one to finish used to make Corneta stop waiting for the other.
- Deleting a stream or its recording takes all of its files or none. With one of them in use, the others used to go. A recording on a drive that is not connected stays there, and so does another video with the same name in your folder, such as a version you edited. Corneta tells you which folders those videos are in.
- With a recording open in another program, making room for new ones no longer deletes the next one in its place. A folder written in two ways counted twice, so recordings left before the limit.
- Setting the clock of the computer during a stream no longer changes its time on air, or the length and the averages of its report.
- Adding the chat overlay to OBS no longer replaces the alerts overlay.
- In OBS 30, alerts no longer leave a black box on the stream, and the platform's name can be read.
- Overlays fit the OBS canvas, whatever its size. On a canvas smaller than 1080p they went past the edges, and on a larger one they left part of it empty. If you already have one, use **More settings → Add to the current OBS scene**. Anything you arranged by hand stays as it is.
- On macOS, Corneta says when an overlay it added needs OBS to be closed and reopened to appear, which happens with the first Browser source of an OBS.
- The list of connected chats shows both platforms when your channel has the same name on two of them.
- The preview of a report's recap image fits the window instead of being cut off.
- The buttons of the recording's player can be read in the light theme.
- During a live, the newest chat messages and the field to answer them stay above the bar with **Cut the stream**.
- Scrolling up in the chat keeps your place while new messages arrive, and the chat keeps following the newest ones when the window changes size.
- Cancelling while Corneta waits for OBS no longer leaves an open live on YouTube that stops the next one from starting. It becomes private and is used for your next live.
- **Cancel** always keeps you off the air, even while Corneta still prepares the live or sets OBS up, and the end of one live no longer cuts the next.
- A raid, a resub, gift subs, bits, KICKs or Jewels during a live no longer leave the phone Deck blank. Each alert says what happened, and **Mark moment** confirms on the phone where the moment was saved.
- The phone Deck says that you are live only when the picture arrives. Until then it can cancel, and it tells you when something is missing on the PC.
- Signing out of YouTube also removes the stream key that Corneta kept for that account.
- Trying a destination again right after it fails no longer leaves it stopped.
- After a pause, Corneta says that you are back only when your picture is, and warns you when the pause screen stays on air.
- A platform that gets the second canvas of OBS is no longer shown as on a break. It keeps your camera and microphone during a pause, and Corneta tells you so.
- The pause screen keeps its exact colors on every destination, whatever color settings OBS uses.
- On NVIDIA cards, converted destinations no longer drop for a moment each time the pause screen comes in.
- A pause picture in WebP, GIF or BMP appears on the stream instead of a dark screen. An animated one shows its first frame. A photo from a phone appears upright, and a file that does not open is refused when you choose it.
- A stream that Corneta has to encode again to show the pause screen, such as one in 10-bit color or 4:4:4, goes on air even when OBS leaves its keyframe interval on automatic. Before, it could wait forever.
- Vertical destinations, such as TikTok and Instagram, show the whole pause screen instead of cutting its sides. The default screen has a vertical version, and a picture of yours appears whole over a blur of itself.
- A pause video in another shape is no longer stretched. On wide destinations a portrait video appears whole over a blur of itself, and on vertical ones it fills the screen. The default screen also keeps its shape when your OBS canvas is not 16:9.
- Sound comes back in step with the picture after the pause screen. It could come back up to 54 ms early.
- A stream that ends while **Reports** is open joins the list by itself.
- When a stream could not be recorded, its report says why, such as a full disk or a folder that is gone, instead of asking you to turn on a recording that was already on.
- A clip can no longer be saved over the recording it comes from.
- The chat pace in a report counts the messages of each whole minute. A burst of two seconds no longer shows as hundreds of messages per minute.
- Without a connection to OBS, Corneta's log no longer gets the same line every five seconds.
- **Find camera** recognizes the streamer in more webcams, including dark rooms and faces that fill the screen, and avoids picking a character, photo or emote instead.
- The camera area of a suggested clip follows the edges of the webcam instead of running into the content next to it. A webcam beside the content is no longer repeated in the content area.
- On macOS and Linux, the recap image can be copied and saved.
- On macOS, quitting with Cmd+Q, the app menu or the Dock during a live asks for confirmation instead of cutting the stream.
- On macOS, hotkeys can be set with the mouse, Cmd+F searches the floating chat, and the sign-in code is copied for you. Corneta keeps answering while its window is hidden or covered, and the Mac stays awake during a live.
- On macOS, Cmd+W, Cmd+M, Zoom and a double click on the title bar work on Corneta's windows, and the menu bar follows the language of the app. The system no longer replaces words while you type channel names, keys and addresses.
- On macOS, the pinned floating chat stays in sight over games and apps in full screen and on every desktop, and its buttons answer the first click.
- On macOS, replays show their first picture before you press play, pasting a key takes one click, and notifications appear while Corneta is in front.
- On macOS, recordings of HEVC streams open in QuickTime Player and show a preview in the Finder.
- On macOS, OBS, sign-in pages and other programs open in front of Corneta after you use a key or password field, instead of hidden behind its window.
- On macOS, opening at login keeps working after you move Corneta to another folder. Open straight from the downloaded disk image, Corneta asks you to drag it to Applications instead of failing to update or to open at login.
- With Reduce Motion on, lists such as the language and the sound output open in place on macOS 15.
- Settings no longer keeps the phone panel on "Starting…" after it is ready.
- On Windows, Corneta's window no longer gets a little taller each time it opens.
- Corneta's window opens inside small displays, beside the Dock, panels or taskbar, with its buttons in reach.
- On macOS and Linux, windows come back where you left them and at the same size: on small displays, beside a second display, after closing maximized and from the tray.
- Opening the floating chat again brings it back when it is minimized.
- The window can be moved, maximized, minimized and closed during the first-time setup.
- On Linux, stream keys and sign-ins can be saved with KDE Wallet and on systems where no login has opened the password vault, such as automatic logins and window managers. Without a vault, Corneta says what to install.
- On Linux, notifications, the tray menu and error messages follow the system language, like the rest of Corneta.
- The AppImage opens links, folders, sign-in pages and OBS on distributions with newer libraries, such as Arch, and encodes with the GPU driver installed on the system.
- On Linux with an NVIDIA card, Corneta starts with the settings that the driver needs, so its window no longer opens empty or closes right away.
- On Linux, Corneta loads its window again when the page stops working, and changing the theme no longer closes it on computers without GPU acceleration.
- On Linux desktops that show no tray icons, closing the window quits Corneta instead of leaving it out of reach.
- On Wayland, the floating chat opens at its full size, and its pin opens the desktop's window menu, where you can keep it on top.
- On Wayland, links and sign-in pages bring your open browser to the front instead of staying behind Corneta.
- On Linux, the buttons that paste a key or a code work, Ctrl+Z undoes what you typed, save windows start in your home folder, and saved files keep their extension.
- On Linux, the load of AMD cards appears during the live and in the report.

## [0.20.1] - 2026-12-20

### Changed

- Portrait streams can keep using GPU cropping and scaling when the input video dimensions arrive after the audio.
- H.264 live relays that copy video and audio start forwarding video sooner, including after a reconnect.
- Exporting report history reuses completed summaries for unchanged sessions and reads the remaining reports individually.
- Live question grouping reuses unchanged messages, and replay chat loads faster when there are moderation events.
- Replays can start while recordings finish preparing. Compatible fragmented MP4s open faster using an in-memory seek index.
- Automatic replay preparation reads compatible recordings in file order and reserves space for the final index to avoid a second copy.

### Fixed

- Replays keep playing when preparation finishes and follow the last of several rapid seeks.
- Standby screens preserve the audio timeline when input audio is late and avoid replaying long gaps in a single burst.
- Video-only streams using standby screens skip the eight-second wait for audio and keep the video flowing with a silent audio track.

## [0.20.0] - 2026-12-12

### Added

- Clip suggestions use distinct reactions and clip requests from saved chat. Without saved chat, Corneta looks for sustained bursts of activity. Previews start up to 30 seconds before the reaction.
- Local camera detection and per-clip framing for vertical exports, with the option to retry failed exports.
- Group repeated questions, dismiss them with undo, and listen to them on Windows from the main chat or the floating window.
- Per-channel chat results, scoped replay moderation and safer recording cleanup.
- Chat search, reply and moderation controls in the floating window, recent message and alert history, compact mode and an always-on-top switch.
- Phone Deck confirmation options, emergency sounds, screen wake status, a home screen manifest and a shortcut back to the latest messages.
- Instant help and guide search with collection filters, extra upload calculator destinations and a mobile download link for Windows users.

### Changed

- Reduced redundant work in stream preparation, bitrate adaptation, slate switching, replay, reports and clip exports. Phone Deck batches messages and limits work for slow clients.
- Improved keyboard navigation, focus, contrast, small window layouts, unsaved edit prompts and live control feedback.
- The site separates editorial styles, caches public installer metadata and provider settings, and supports shared Kick rate limits through Upstash Redis REST.

### Fixed

- Clip suggestions skip gaps in recordings. Manual markers take priority, and audience jumps, raids and alerts require explicit selection.
- Updated the software AV1 encoder on macOS and Linux to prevent stalls while preparing standby videos.

## [0.19.0] - 2026-12-07

### Added

- Native Linux .deb and AppImage installers for x86-64 and ARM64, with signed in-app updates for each format.
- OBS discovery on Linux for native and Flatpak installations, with stream keys stored through Secret Service.
- Global shortcuts on X11 and support for the desktop shortcut portal on Wayland.
- Open at login on Linux, including when running Corneta from an AppImage.
- Use Deck and Mesa on a Linux local network without internet access.
- NVIDIA encoding and decoding through NVENC and NVDEC. Compatible Intel and AMD drivers can use VA-API for H.264 after a device check.

### Changed

- The homepage leads with the Microsoft Store for Windows installs.
- First-stream, multistream and comparison guides link to the Microsoft Store on Windows and the Mac downloads on macOS.

### Fixed

- Vertical clips keep audio and video in sync and respect the selected duration when the recording contains a gap between video frames.

## [0.18.1] - 2026-12-06

### Added

- Share a link to the Windows download options from a phone.

### Changed

- On a Mac, the website offers the Apple Silicon and Intel installers as its primary downloads.
- The multistream upload calculator links directly to Corneta in the Microsoft Store.
- First-stream, multistream and comparison guides link directly to Corneta's download options.
- The homepage puts the download options above the product demo.

### Fixed

- macOS packaging resumes notarization after a connection interruption and retries disk image creation when the image service is busy.
- Recording settings preserve long folder paths. On macOS, recordings and exported clips also keep trailing spaces in folder names selected in Finder.
- Preparing an interrupted recording for replay recovers intact audio and video packets when the last packet was only partially written.
- Standby video preparation counts small encoded packets as progress while FFmpeg is still writing the file.

## [0.18.0] - 2026-12-01

### Added

- Native macOS 14+ builds for Apple Silicon and Intel, including bundled media tools, VideoToolbox, OBS discovery, Keychain integration, Finder actions and architecture-specific signed distribution.

### Fixed

- Opening or saving settings, reports and diagnostics keeps the desktop event loop responsive while the native file panel is open.
- Importing settings waits for confirmation and replaces the current configuration only after saving its recovery copy.
- When OBS starts sending again, Corneta reconnects a stalled input reader while keeping the standby stream and its destinations connected.
- Repeated login launches keep Corneta in the background. Opening it manually on macOS restores the existing window, including when the first instance is still starting.
- A temporarily inaccessible credential vault preserves the last confirmed status in Settings and no longer triggers a false lost-key report.
- Recording continues to monitor available space and stalled timestamps while FFmpeg reports progress.
- Checking a recording folder preserves existing files. Test recordings keep earlier videos, and macOS warns when the selected volume can disconnect.
- OBS profile detection follows custom configuration and profile folders, including on macOS.
- Replay waits for video data before restoring a seek when opening a recording or switching segments.
- Sidebar shortcuts recognize Option and a number key on Mac keyboard layouts that produce a symbol.
- Standby image and video preparation releases stalled encoders and respects cancellation during stream setup.

## [0.17.0] - 2026-11-20

### Added

- **OBS chat message highlight:** a third local Browser Source (**Message highlight**) puts any chat message on screen in one click from Chat, pop-out chat or the phone Deck, with dark/light theme, position, scale, auto-hide duration, `Esc` to clear, and automatic removal if moderation deletes the message.
- **Separate vertical canvas (Dual Canvas):** vertical destinations can now take a dedicated 9:16 RTMP feed (with a local `_vertical` stream key, e.g. from Aitum Vertical) and copy it in **Smart** mode with no extra re-encoding, without blocking horizontal destinations when the vertical canvas is off.
- **Camera + game vertical framing:** the vertical reframe editor can stack a camera crop on top of a game crop directly from a single 16:9 OBS scene, with adjustable camera height.
- **Enhanced RTMP (HEVC and AV1):** Corneta accepts HEVC (`hvc1`) and AV1 (`av01`) from OBS, detects the OBS profile codec, splices the BE RIGHT BACK slate cleanly, and copies compatible destinations in Smart mode.
- **Frozen-picture and no-sound alerts:** Corneta warns you if the OBS video freezes or goes silent during a live, with rate-limited notifications so alerts stay calm.
- **Category autocomplete and live profiles:** search platform categories as you type and switch between saved profiles that restore title, category and destinations together.
- **Cross-stream trends and batch moment clips:** compare recent streams side by side in **Reports** and export multiple marked moments into clips in a single queue.

### Changed

- **NVIDIA vertical pipeline in VRAM:** single-frame vertical 9:16 re-encoding on NVIDIA cards now keeps decoding, scaling and encoding in GPU memory and stays on the GPU path across healthy runs.
- **Interface polish:** refined the Live cockpit hierarchy, preflight summary, upload bandwidth ruler, vertical safe-zone guides and contrast across light and dark themes.

### Fixed

- Capped the BE RIGHT BACK slate and program bitrate to the strictest copy destination so platforms don't reject the transition.
- Stopped the silence probe from lingering after a live ends, kept camera/game crop overlap legible in the reframe editor, and keyed cached category suggestions per signed-in account.

### Security

- **End-to-end encrypted Deck sessions:** traffic between the phone Deck and Corneta over local Wi-Fi now negotiates ephemeral X25519 keys with ChaCha20-Poly1305 AEAD and strict per-direction monotonic nonces (`v2` pairing; previously paired `v1` devices are prompted to re-pair once).
- **Remote OAuth revocation on sign-out:** signing out of Twitch, YouTube or Kick now removes local vault tokens first and attempts best-effort RFC 7009 remote token revocation (including a dedicated Kick revoke endpoint in the Setup API), notifying you calmly if the platform could not be reached.

## [0.16.0] - 2026-11-16

### Added

- A rehearsal without an audience, in first-time setup and on the Live screen. For about 30 seconds Corneta sends what OBS is producing to Twitch's test mode and to a private YouTube broadcast, then shows the frame that arrived and what each platform said. Platforms that have no test mode, or have no stream key yet, are left out and say which, and the real stream key is never used for a rehearsal.
- The OBS step shows three lights (OBS open, remote control on, stream pointed at Corneta) that turn on by themselves, with one instruction at a time, instead of only saying that OBS was not found. Corneta now reads the WebSocket port and password from OBS's own settings, so the password is asked for only when OBS refuses it.
- "I pasted them into OBS": setting OBS up by hand now counts as ready when OBS can't be reached to confirm it.
- The OBS step asks which program you stream with: OBS Studio, Streamlabs or another app. Corneta picks Streamlabs for you when it is on the PC and OBS is not, and you can change the answer at any time. Outside OBS it shows the two fields to paste, and since it can't press play there, the rehearsal and the go-live message ask you to start the stream in that program.
- The empty chat offers the channels of the accounts you already signed in to, in one click.
- After your first live, the Live screen offers the phone panel once.

### Changed

- First-time setup has three steps (platforms, OBS, rehearsal) instead of six. The upload test runs in the background, and the phone panel moved out of setup.
- BE RIGHT BACK is on by default in new installs. Existing installs keep their setting.
- When going live fails, the error names the cause and offers the fix that fits it. If another program holds the port OBS sends to, one button moves Corneta to a free port, points OBS at it and tries again. The support codes moved under "Ask for help", and the panel no longer repeats itself in a toast.
- The go-live shortcut asks for a second press before ending a live.
- The Protections card only shows a check when the recommended protections are on.

### Fixed

- The OBS tip on the Live screen no longer says Simple mode is already right: Simple mode doesn't expose the keyframe interval.
- "About" no longer gets cut off in the sidebar at the smallest window size.

## [0.15.1] - 2026-11-15

### Changed

- Destinations that Corneta re-encodes with an NVIDIA card now decode, scale and encode on the card, which cuts the processor work of each one to about a fifth. If the card refuses, the destination goes back to the previous path on its own.

### Fixed

- Auto-bitrate now reacts to a network drop late in a long live. Before, it followed FFmpeg's average speed since the connection opened, which barely moves after the first hour.
- The chat reconnects when its Twitch, Kick or Cinefy connection dies silently. Before, it could stop receiving messages while still showing as connected.
- A settings file that Corneta can't use is kept under another name, and Corneta tells you, instead of being replaced by the defaults on the next change.
- When your settings can't be saved, Corneta says so, and going live saves them again first instead of starting with the previous settings.

### Security

- An imported settings file can no longer name a destination after one of Corneta's own vault entries, which would have sent an account token as that destination's stream key when going live.

## [0.15.0] - 2026-11-15

### Added

- When YouTube warns about the stream's settings during a live, such as a keyframe interval outside its recommendation, the destination's row offers "Fix it now": Corneta re-encodes that destination until the live ends, following its preset's keyframes, bitrate and frame rate. The row also shows where to change the setting in OBS, so the warning doesn't come back next time.

### Changed

- Destinations that Corneta encodes with x264 use the veryfast preset, which keeps up with a live on a typical streaming PC.

### Fixed

- If the GPU encoder fails mid-live for a destination that Corneta encodes, that destination switches to x264 until the live ends instead of failing again on every reconnect, and Windows says so.
- A destination stuck on a dead connection now reconnects on its own: after 15 seconds without sending anything, or after 25 seconds when the platform never finishes opening the connection. Before, it could keep showing LIVE while sending nothing.
- Going live waits for the ingest server to answer before opening the automatic YouTube broadcast, so a server that fails to start no longer opens a broadcast for nothing.
- The Live screen lists the destinations that are actually streaming. Switching a destination off or changing profiles mid-live no longer hides one that is still on air, the "on air" count no longer goes past the total, and a destination without a URL no longer sits in Connecting.
- The chat's Alerts button keeps pulsing and counting after the 100th alert.
- The pop-out chat's "Open Corneta" button brings the main window back when it is hidden in the tray.
- Pausing a destination, ending or cancelling a live, the go-live shortcut, the start-with-Windows switch and opening the pop-out chat now show an error when they fail, instead of failing silently.

## [0.14.0] - 2026-11-15

### Added

- During a live, each destination whose account is signed in shows whether the platform itself confirms the live. YouTube also passes on its own grade of the stream, such as a keyframe interval outside its recommendation.

### Fixed

- If the ingest server or the BE RIGHT BACK publisher crashes mid-stream, Corneta restarts it on its own and the live carries on: viewers see the BE RIGHT BACK screen for a few seconds while OBS reconnects, and the PC and the paired phone say the ingest server is back. After three ingest server crashes within two minutes, the live still ends with an error.
- When a live ends because of an error, or a start is cancelled after the automatic YouTube broadcast was opened, Corneta now ends that broadcast instead of leaving it on air without video.

## [0.13.3] - 2026-11-15

### Added

- The website and README link to Corneta's official Microsoft Store listing alongside the standalone Windows installer.
- The website footer and the README show Product Hunt's review badge, linking to Corneta's Product Hunt page. The website serves its own copy of the badge, so visitors never load anything from Product Hunt.

### Changed

- The website's deck mode section shows the phone lying sideways like a stream deck, with what the main buttons do and how a combo runs several steps from one button.

### Fixed

- The pop-out chat no longer sends crash reports for a harmless browser warning while messages resize. It now measures message heights on the next frame, so the warning stops firing.
- When another program, or a port reservation by Windows, blocks one of Corneta's local ports, the error shown when going live now names that port. Before, Windows users only saw that the ingest server crashed.
- Stopping a live and going live again right away no longer ends the new live with a false "ingest server crashed" error from the previous session's server.
- A closed OBS or a rejected OBS password no longer counts as a Corneta crash when Corneta starts or stops the OBS stream for you.
- Website error reports keep the stack details that error tracking needs to group them.

### Security

- Usage data and crash reports from the app no longer let the analytics service work out an approximate location (city and coordinates) from the connection, as the privacy policy promises. The app's native crash reports and the website already worked this way.
- The ingest server no longer opens an unused MoQ listener on port 8892 on every network interface.
- Website error reports remove local file paths from stack frames.

## [0.13.2] - 2026-11-01

### Added

- Microsoft Store installations can check for updates inside Corneta and request installation through the Store, with progress, cancellation handling and protection against updating during a stream.
- A Microsoft Store MSIX build with verified package identity, isolated settings and credentials, Store-managed updates, and Windows startup-task support.

### Changed

- Corneta speaks English by default in the app, the installer and the website, and switches to Portuguese only when Windows or the browser asks for it. The Portuguese home page of the website moved to `/pt-BR`.
- Every help article and guide on the website has an English version. The OBS overlays, the Table studio and the sign-in errors follow the app's language.
- The project contact is now contact@corneta.live.
- Source code, documentation and contribution templates are written in English.

### Fixed

- Cinefy subscribers showed the subscriber badge twice. They now get a single SUB badge, with the subscription length in its tooltip.

### Security

- Release files get GitHub build provenance attestations, and the installer gets an SPDX SBOM of the source dependencies. See [how to verify a release](docs/SIGNING.md#verify-where-a-release-was-built).
- CodeQL and OpenSSF Scorecard analyze every change to `main`.

## [0.13.1] - 2026-10-25

### Removed

- The privacy Guardian, the experimental feature that read the screen and covered the picture with BE RIGHT BACK when a term from your list appeared. With it go the 12-second delay it added to the stream and the text recognition bundled in the installer. The reading models it had downloaded are deleted the first time you open the app.

### Changed

- Deck mode readiness on the phone counts the right safety nets: BE RIGHT BACK, auto-bitrate and the black screen alert.
- Telemetry no longer sends whether the Guardian was on.

## [0.13.0] - 2026-10-25

### Added

- Deck mode (optional): your phone becomes the stream's control panel over your home Wi-Fi, without an app or an account. Pair it from **Settings → General → Deck mode** by scanning a QR code and confirming a 4-digit code on the PC.
- Big buttons on the phone for Mark this moment, BE RIGHT BACK, the OBS microphone and scene, title and game, a chat message, pausing a single platform, End stream (hold for 1.5 s) and GO LIVE (hold for 1 s).
- Phone warnings that come with the fix: black screen, muted mic, lost OBS signal, a platform reconnecting, raids, gifts and mentions.
- Chat from every platform, the stream's health and the end-of-stream summary on the phone, in portrait, landscape or on a tablet.
- Per-device personalization (buttons, warnings, vibration, theme, left-handed mode and sizes) and combos that run several steps from one button.
- An optional deck mode step in the first-time setup.

### Security

- Deck mode only opens a port on the home network while it is on, accepts only devices you allowed and never sends stream keys, passwords or tokens to the phone. The connection is not encrypted, so it should not be used on public Wi-Fi.

## [0.12.0] - 2026-10-25

### Added

- Optional black screen alert: when the picture from OBS stays completely black for more than 10 s, Corneta warns you on the Live screen and with a Windows notification.
- Mark this moment also places a marker on the Twitch VOD when the Twitch account is connected and Twitch is on air.
- The Mark this moment button shows your global hotkey.
- Update notices: Corneta checks for a new version when it opens and every 6 hours, and notifies you from the tray, once per version and never mid-stream.

## [0.11.0] - 2026-10-22

### Added

- Twitch GIFs, giant emotes, 7TV zero-width emotes and 7TV emotes in Kick chat.
- Bits with the cheer's icon and color, links that open in the browser and highlighted mentions.
- Badges with images and their name on hover.
- Messages with context: replies, first messages, announcements, highlighted and paid messages, channel point redemptions, celebrations, `/me`, Twitch shared chat and platform notices.
- Pinned messages, polls and predictions at the top of the chat, with votes in real time.
- Visible chat modes: slow mode, followers-only, subscribers- or members-only, emote-only and no repeated messages.
- New alerts: gifted subscription continuations, pay-it-forward gifts, watch streaks, charity donations, YouTube gifts, KICKs, channel point redemptions, milestones, Hype Trains and shared chat.
- Synced moderation: a timeout or ban removes the person's messages from the app and the overlay.
- The message field respects each platform's limit, and the report replay keeps emotes, badges and highlights.

### Fixed

- Kick chat connects again after Kick changed its chat connection key; Corneta asks Kick for the current key on every connection.
- Kick channels with `_` in their name are found.

## [0.10.0] - 2026-10-20

### Changed

- New interface: screens grouped under **Streaming** and **Set up**, a Live screen with four readiness indicators and side drawers, and **GO LIVE** in a fixed bar that says what is still missing.
- A pending platform no longer holds up the others: Corneta goes live with the ready ones and tells you which one was left out.
- **Platforms** shows one row per destination with the single action still missing, and lists experimental platforms separately.

### Added

- Guided first-time setup that replaces the tour, available again from **About → Redo first-time setup**.
- With **YouTube on autopilot**, YouTube counts as ready without pasting a key; Corneta creates the broadcast and the key when you go live.

### Fixed

- With OBS closed, Corneta no longer says "OBS connected" next to an alert.
- Keyboard navigation highlights only the focused button instead of outlining the whole screen.

## [0.9.0] - 2026-10-19

### Added

- Reply from the chat to the channel the message came from.
- Timeout and ban on YouTube and Kick.
- Twitch follower alerts in the app.
- **Fetch from account** for the Twitch and Kick stream keys, straight into the Windows vault.
- Chat suggestions for the Twitch, YouTube and Kick accounts you signed in to.
- YouTube visibility and made-for-kids options for the automatic stream, the "watching" count without an API key and a warning when the daily quota runs out.
- **Smart** encoding mode and **Set it up for me** for the OBS video, with **Undo**.
- Global hotkeys for Mark this moment and BE RIGHT BACK.
- Export the stream's moments as YouTube chapters, CSV or EDL.
- Starting with Windows opens Corneta in the tray.

### Fixed

- Cleaning up old recordings only deletes videos Corneta can prove are its own.
- Importing settings keeps this computer's OBS password, YouTube API key and recording folder, and refuses malformed files.
- A dropped connection is no longer mistaken for a refused key.
- A wrong OBS password shows as **Password refused**.
- Changes made in the separate chat window are no longer lost, and sign-in opens the browser only once.
- FFmpeg and the local server close when Corneta closes suddenly.
- Leftover temporary replay files are cleaned up when the app opens.
- The interface is lighter during the stream.

## [0.8.5] - 2026-10-18

Versions 0.8.2, 0.8.3 and 0.8.4 were never published; their changes are included here.

### Changed

- Recording replay shows that it is opening, lets you retry or open the file in another player, and can prepare large recordings once so they open faster.
- Crash reports, when turned on, identify the exact app version.

### Fixed

- The maximize button of the separate chat window works again, and failed window actions show a message.

### Security

- `rustls` and `quinn-proto` were updated to versions without known flaws, and the updater no longer includes the unused ZIP extraction.

## [0.8.1] - 2026-09-10

### Added

- First release published on GitHub, with the Windows installer, `SHA256SUMS.txt` and the third-party compliance bundle.

[Unreleased]: https://github.com/pitroldev/corneta/compare/v0.21.0...HEAD
[0.21.0]: https://github.com/pitroldev/corneta/compare/v0.20.1...v0.21.0
[0.20.1]: https://github.com/pitroldev/corneta/compare/v0.20.0...v0.20.1
[0.20.0]: https://github.com/pitroldev/corneta/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/pitroldev/corneta/compare/v0.18.1...v0.19.0
[0.18.1]: https://github.com/pitroldev/corneta/compare/v0.18.0...v0.18.1
[0.18.0]: https://github.com/pitroldev/corneta/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/pitroldev/corneta/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/pitroldev/corneta/compare/v0.15.1...v0.16.0
[0.15.1]: https://github.com/pitroldev/corneta/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/pitroldev/corneta/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/pitroldev/corneta/compare/v0.13.3...v0.14.0
[0.13.3]: https://github.com/pitroldev/corneta/compare/v0.13.2...v0.13.3
[0.13.2]: https://github.com/pitroldev/corneta/compare/v0.13.1...v0.13.2
[0.13.1]: https://github.com/pitroldev/corneta/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/pitroldev/corneta/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/pitroldev/corneta/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/pitroldev/corneta/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/pitroldev/corneta/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/pitroldev/corneta/compare/v0.8.5...v0.9.0
[0.8.5]: https://github.com/pitroldev/corneta/compare/v0.8.1...v0.8.5
[0.8.1]: https://github.com/pitroldev/corneta/releases/tag/v0.8.1
