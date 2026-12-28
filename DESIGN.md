---
name: Corneta
description: "Stream to every platform at once, without the headache."
colors:
  bg: "#100b07"
  surface: "#1a130c"
  surface-2: "#221a10"
  surface-3: "#2e2314"
  border: "#3d301c"
  border-soft: "#281f12"
  ink: "#fcf3e3"
  ink-muted: "#c6b69b"
  ink-faint: "#9e8c70"
  brass: "#ffb323"
  brass-strong: "#ffc857"
  brass-ink: "#2a1c00"
  tomato: "#ff5a36"
  tomato-strong: "#ff7a55"
  live: "#ff4733"
  ok: "#56e39b"
  warn: "#ffc23d"
  bad: "#ff5e57"
  info: "#6aa6ff"
  night: "#0b0805"
  panel: "#0b0805"
typography:
  display:
    fontFamily: "Baloo 2, Segoe UI, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Baloo 2, Segoe UI, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Baloo 2, Segoe UI, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.015em"
  nav:
    fontFamily: "Baloo 2, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.25
  action:
    fontFamily: "Baloo 2, Segoe UI, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1
  body:
    fontFamily: "Inter Variable, Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter Variable, Inter, Segoe UI, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.025em"
rounded:
  sm: "4px"
  md: "7px"
  lg: "10px"
  xl: "14px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.brass-strong}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-tomato:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.night}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-tomato-hover:
    backgroundColor: "{colors.tomato-strong}"
    textColor: "{colors.night}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-danger:
    backgroundColor: "rgb(255 94 87 / 0.15)"
    textColor: "{colors.bad}"
    typography: "{typography.action}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  button-subtle:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "40px"
  input-default:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  badge-brass:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  card-solid:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "20px"
  nav-active:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.nav}"
    rounded: "{rounded.md}"
    padding: "12px"
---

# Design System: Corneta

## Overview

Interface copy follows the [voice and tone guide](docs/VOICE-AND-TONE.md), shared with the site and the editorial content. This document defines the visual language without duplicating the writing rules.

**Creative North Star: "A Corneta Poster at Work"**

Corneta is a desktop tool in **Operate** mode with the authorial voice of a poster and a comic: dark ink, warm paper, brass, tomato, solid blocks, sturdy type and dry shadows. The visual expression serves fast reading of a live-stream operation; the brand shows up in precise details, without competing with state, content or the next action.

In reports, the narrative is live-first and editorial. Each viewport must have one clear protagonist: the title and the numbers of the stream, then its audience with the moments beside it, and every other subject folded below, with the technical data last. Health and incidents are secondary notes inside the technical chapter, never the headline of the stream. Empty, missing, loading, unavailable and error states must say honestly what happened and which action is still possible.

The dark theme is the normative reference for the tokens above. The light theme keeps the same semantic roles, swapping ink for warm paper/comic surfaces while keeping brass, tomato and dark shadows; the actual overrides live in `src/index.css` and must not create a second component naming scheme.

**Key Characteristics:**

- Operational poster/comic, not a generic corporate dashboard.
- Brass for selection, orientation and the main action; tomato for call-outs and the live state.
- Solid surfaces and tonal hierarchy before borders.
- Hard, offset shadows with no blur.
- One protagonist per viewport, with technical complexity revealed on demand.
- Visible focus, AA contrast, reducible motion and honest states.

## Colors

The palette combines brown-black ink, warm papers, ivory and two high-energy print accents.

### Primary

- **Action Brass** (`colors.brass`): marks selected navigation, primary buttons, editorial icons, progress and highlighting.
- **Lit Brass** (`colors.brass-strong`): hover response on brass actions.
- **Ink on Brass** (`colors.brass-ink`): keeps text and focus readable on brass surfaces.

### Secondary

- **Call-out Tomato** (`colors.tomato`): emphatic action, live state and badges that need to interrupt scanning.
- **Lit Tomato** (`colors.tomato-strong`): hover response of the tomato call-out.

### Tertiary

- **Live Red** (`colors.live`): on-air presence and pulse.
- **Steady Green**, **Attention Yellow**, **Failure Red** and **Information Blue** (`colors.ok`, `colors.warn`, `colors.bad`, `colors.info`): semantic states; never trade these roles for decoration.

### Neutral

- **Background Ink** and **Navigation Panel** (`colors.bg`, `colors.panel`): app shell and sidebar.
- **Dark Papers** (`colors.surface`, `colors.surface-2`, `colors.surface-3`): layers by fill, from main content to supporting content.
- **Strokes** (`colors.border`, `colors.border-soft`): necessary divisions, not an automatic outline around every block.
- **Reading Ivories** (`colors.ink`, `colors.ink-muted`, `colors.ink-faint`): main content, supporting text and metadata.
- **Shadow Night** (`colors.night`): dry shadow and the replay stage.

### Named Rules

**The Solid Ink Rule.** Use solid patches of brass, tomato or surface; do not introduce glow, glass, generic gradients or decorative halos.

**The Semantic Signal Rule.** Green, yellow, failure red and information blue communicate state. Brass and tomato carry brand and priority; they do not replace the meaning of a state.

## Typography

**Display Font:** Baloo 2 (with Segoe UI and system-ui as fallback)

**Body Font:** Inter Variable / Inter (with Segoe UI and system-ui as fallback)

**Character:** Baloo 2 brings the rounded heft of signage and comics; Inter keeps explanations, controls and dense data crisp. The contrast between the two families is part of the identity and also separates story from instrumentation.

### Hierarchy

- **Display** (800, 2.125rem in a report, 1.75rem on its card in the list, line-height 1.05): the title of a stream. A long one shrinks so it still fits two lines.
- **Headline** (800, 1.875rem, line-height 1.05): screen title, stream portrait and editorial section.
- **Title** (800, 1.25rem, line-height 1.05): panel, modal and technical disclosure titles.
- **Navigation** (700, 1rem, line-height 1.25): main sidebar navigation.
- **Action** (700, 0.875rem, line-height 1): brand buttons and compact CTAs.
- **Body** (400, 0.875rem, line-height 1.5): explanations and operational content; editorial descriptions stay within about 42rem.
- **Label** (700, 0.6875rem, tracking 0.025em, uppercase): kicker, stat, badge and short metadata.

### Named Rules

**The Two Voices Rule.** Use Baloo 2 for titles, navigation, protagonist numbers and brand actions; use Inter for reading, descriptions, forms and instrumentation.

**The Poster, Then Footnote Rule.** The hierarchy starts with a short, heavy phrase; context and precision come below in smaller Inter, never squeezed into the same title.

## Layout

The desktop shell uses a 16rem sidebar and a scrollable main area with 2rem padding. Below 1024px of width or 720px of height the sidebar shrinks to a 4rem rail of icons, so the content keeps its room down to the smallest window, 920×600. Measure responsiveness by the width left after the sidebar, with container queries, not by the whole window. Live, Chat and Overlays fill the window and scroll inside their panels; the other screens scroll as a page. Those pages are capped at 64rem.

The base rhythm uses 4px steps and relies mostly on 8, 12, 16, 20, 24 and 32px. Blocks of a page are 16px apart. Within a block, titles, cards and controls sit closer together so each block reads as one unit.

Content and controls stack in one column. Only pairings that gain a real comparison sit side by side: the audience of a stream with its moments, the platforms of a live with the chat, the three quality modes, the replay with its chat on a wide window. The main column always gets more width than the supporting one.

In reports, keep this progression: title and numbers → audience and moments → replay → community → channels → comparison → technical. From the replay on, each subject is a line that opens; replay adjustment details stay hidden until there is a need or evidence of a problem.

### Named Rules

**The One Protagonist Rule.** Each viewport has one dominant block; auxiliary grids must not compete with it in size, color or shadow.

**The Sidebar-Aware Rule.** The wide breakpoint only applies when the content left after the sidebar's 16rem can hold both columns without crushing text or controls.

## Elevation & Depth

The system is tonal by default and uses shadows only as an offset print: depth comes from solid blocks at different surface levels, accent bars and hard shadows. There is no ambient shadow, blur or glow.

### Shadow Vocabulary

- **Pop** (`box-shadow: 4px 4px 0 0 var(--color-night)`): protagonist, empty state, modal and any block that should look like a printed sticker.
- **Pop Small** (`box-shadow: 3px 3px 0 0 var(--color-night)`): editorial icon, platform glyph and compact badge.
- **Pop Brass** (`box-shadow: 4px 4px 0 0 var(--color-brass-ink)`): button or navigation on brass.

### Named Rules

**The Dry Shadow Rule.** Shadows have a visible offset and zero blur; if the depth calls for haze, the solution lies outside Corneta's world.

**The Flat-by-Default Rule.** A regular panel stands apart by its fill. A border or shadow only comes in when it communicates grouping, interaction or protagonism.

## Shapes

Corners are dry, softened just enough to keep controls friendly: 4px on badges and small controls, 7px on buttons and navigation, 10px on panels and 14px on protagonist editorial blocks. Bars, handles and state indicators can be circular when their function calls for continuous reading.

Borders are firm, usually 2px on fields, options and empty states; structural dividers use 1px. Subtle tilts, between about -3° and 2°, belong to badges, the mascot and live states, not to long-form content.

### Named Rules

**The Dry Corner Rule.** Do not turn every component into a capsule. The pill shape is reserved for a timeline, a dot, progress or another naturally continuous element.

## Components

### Buttons

- **Shape:** medium dry corners (7px); heights of 32, 40 and 56px for `sm`, `md` and `lg`.
- **Primary:** brass block, dark ink, Baloo 2 bold and a dry brass shadow; hover lights up the brass.
- **Tomato:** emphatic call-out in tomato, dark ink text and a dry night shadow.
- **Ghost / Outline / Subtle:** ghost is text only, with a fill on hover; outline uses a 2px stroke; subtle rests on `surface-2`.
- **Danger:** failure color on a translucent layer with a semantic border; confirmation changes the label instead of relying on color alone.
- **Active / Disabled:** actions with a shadow shift 4px and lose the shadow when pressed; disabled ones sit at 40% with no interaction or shadow.
- **Focus:** dry 3px brass outline with a 2px offset; on brass, the outline turns dark ink.

### Chips

- **Style:** compact sticker with a 4px radius, 2px × 8px padding, uppercase label and wide tracking.
- **State:** semantic tones always use the matching contrast text; platform glyphs keep their official color and get a short shadow.

### Cards / Containers

- **Corner Style:** regular panel at 10px; protagonist editorial block at 14px.
- **Background:** `surface` for main content and `surface-2` for nested or supporting content.
- **Shadow Strategy:** no shadow by default; `pop` only on protagonists, empty states and modals.
- **Border:** none by default; use a brass bar, a soft divider or a semantic border when it carries meaning.
- **Internal Padding:** 20px on a regular panel; 24–32px on responsive protagonists.

### Inputs / Fields

- **Style:** 40px tall, `surface-2` background, solid 2px border, 7px radius and 12px horizontal padding.
- **Focus:** the border turns brass and the global focus ring stays visible.
- **Error / Disabled:** an error switches border and focus to `bad`; a disabled field keeps its value readable at 50% opacity with a not-allowed cursor.

### Navigation

The sidebar separates what you use during the stream (**Streaming**: Live, Chat, Reports) from what you prepare beforehand (**Set up**: Platforms, Overlays, Quality), with no step numbers — the screens are not a mandatory sequence. The active item is a brass block with an icon, Baloo 2 bold, a short hint in Inter and a dry shadow; inactive items use faded ink and only get a surface on hover. Platforms counts the enabled platforms that still miss something. In a small window the same entries become icons that say their name on hover and on focus.

The state of the stream sits at the top of the sidebar on every screen. On air it becomes the live card: time on air, audience, BE RIGHT BACK and Mark moment. A platform is only named there while it has a problem.

### Live Screen

Everything a live needs fits one screen, and nothing sends the streamer elsewhere to fix it. Off air: a strip with OBS, Internet and Protections, the title and the game, and one row per platform with its switch. Below them, a fixed bar holds GO LIVE, Rehearse and the one sentence that says what is missing, with the button that solves it. The title offers the ones that earlier lives used, each with its game, when it was used and its peak. An error appears in that same bar, next to the button that was pressed. At 1080×800 its message takes one line and the detail another, in every language: write a shorter one instead of letting it wrap. When the bar changes under the pointer it ignores the mouse for half a second, so the second click of a hurry never presses a button that has just appeared; the keyboard always works.

On air each platform keeps its row: how it goes, who is watching and a **⋯** menu with the rare actions and the technical data. The chat stays beside the rows at every window size. One line says whether the PC keeps up, words first and numbers after, and the bar offers BE RIGHT BACK, Mark moment and Cut the stream.

During a pause the top of that screen and the card in the menu turn brass, on every screen: the time away, and the way back as the largest button. The Live screen also shows what viewers see and where the microphone is off. The microphone is only called off for the platforms that already show the pause screen. Until one does, the screen says that the pause is coming in, and a platform that is still connecting is named as such. The rows fade, except for a platform that still gets the camera or has a problem.

In a window of 1560×840 or more, the platforms with the alerts, the chat and the questions stand side by side, and the chat gets the most room. Smaller ones keep the questions and the alerts one click away.

When a live of a minute or more ends, the same screen becomes its summary: time on air, one row of numbers, the audience with up to three best moments tied to the curve, and one main action. It stays until the streamer asks for another live. What went wrong, and the way back to a live that fell, come before it.

**The Now Rule.** Yellow and red say that something is happening now. When it is over the color goes away; what happened is told by the report.

### Boxes and Menus

Short detail opens in a small box next to the button that called it, over everything and inside the window. It holds a few lines and at most one action, or a menu of actions; the arrow keys walk a menu, and Escape, a click elsewhere or leaving it closes the box and returns the focus. Anything longer unfolds in place, below its own row, or opens its screen.

### Notices

Passing notices hang from the title bar, the one strip with nothing to read or press, so they never cover the chat or a button. One line each, with an action when there is something to undo. They wait while the pointer or the focus is on them, and the bar that counts the time of **Undo** stops with them. What is deleted in a row shares one notice, **Undo** brings back the latest first, and nothing leaves the disk while it is there. Escape never closes that one. Whatever deletes with one click calls `ignoreSecondClick`, because the next row moves up under the pointer of a double click.

### Chat

The feed starts at the top. One thin bar above it holds a button for each platform with its audience, which also hides that platform, the search, the questions and the alerts. What is set up once, such as channels and accounts, opens in a dialog from the button at the top right. Alerts enter the feed in the order they arrive, so nothing has to be watched in a second place. As the bar narrows it drops the names, then the words, then the numbers, and each button keeps its name for the pointer and the screen reader.

The floating window gives its height to the feed, with the same bar and a **⋯** menu. **Alerts in their own panel** is opt-in: chat and alerts at the same time, stacked or side by side, with a divider to drag.

### Platforms

One row per platform: what it is, one sentence on how it stands and, when something is missing, the one button that solves it. Only what is missing is in yellow. One row opens at a time, with what that platform needs from the streamer first and the rare fields folded at the end.

### Overlays

The scene on top shows what the viewers will see, with the piece in use outlined; the panel below edits that piece and nothing else: its switch, a row of styles, the color of the channel and what is rare folded in **More settings**. The state in OBS is one line of the panel, with the button that puts it there when it is missing.

**Your look** chooses a color, the letters and a name once for the chat on screen, the pause screen and the images to post, drawn together as they come out. Each one can be set apart.

During a live, a change shows only in the preview, which says so, until the streamer puts it on air. What viewers have now stays in sight beside it.

### Quality

A table compares the three modes with what each platform would receive and what each one costs, in words first. A column never repeats a fixed description: every cell is computed from what OBS sends, the platforms that are ready to stream, the graphics card and the measured internet. A platform that still lacks something keeps its row, with the way to connect it, and stays out of the count. With none ready, the count is of the chosen platforms, and a line says that it shows how the stream will be. What does not change between modes fades, and what goes wrong is named in red. Corneta says it does not know instead of guessing, and the numbers behind the words are folded below the table.

### Settings

Settings opens one topic at a time. The index on the left lists the topics, each with how it stands in a word or two, and the search finds any line by its name or by a similar word and takes the streamer to it. A line has its name, one sentence and its control on the right; what needs more room goes below it. Rare options fold at the end of their topic.

Protections are one list with one name for each, here, on the Live screen and on the phone, divided by what they do: the ones that act on their own and the ones that only warn.

### First-run Setup

First-time setup fills the window below the title bar: a brass step track on the left and one step at a time on the right. It has three steps, each named by what it finishes: platforms connected, OBS pointed at Corneta, and a rehearsal that sends the picture to the platforms without an audience. The upload is measured in the background and reported on the track, not asked about. Any step can be left for later — the dashboard shows what is still missing.

It opens on one question, where the streamer goes live, with every platform as a tile to mark, the streamer's own RTMP server included. Nothing comes marked the first time, and the next screen asks to connect only what was marked. Redoing the setup opens with what is on already marked; one that is unmarked turns off and stays on the list with its key.

Every step lists its items as full-width rows: a platform with its one action in a fixed column on the right, an OBS light, a rehearsal result. Only the tiles of the first question, which hold no field, sit in a grid. The other steps do not use side-by-side grids — at the default 1080×800 window half of the content column is about 340px, too narrow for a sign-in button or a key field without wrapping. The way forward always sits in the footer, with back and the way to leave on the left and the step's main action on the right, so a long result never pushes it below the fold.

The OBS step never says only that OBS was not found. Three lights (OBS open, remote control on, stream pointed at Corneta) turn on by themselves as the user acts, and only the first pending one carries an instruction and a button. The rehearsal ends in a verdict with the frame that arrived from OBS and one line per platform; a failure names its cause and the way out.

OBS is the only program Corneta can set up and start by itself, so the step opens with a three-way picker: OBS Studio, Streamlabs, another app. Detection only pre-selects (Streamlabs when it is on the PC and OBS is not); the streamer's answer is saved and wins from then on. The step title, the track label, the Live strip and its box take the name of the chosen program. Outside OBS the step is one panel with the two fields to paste, shown at once; lights that only OBS can turn on are never shown for another program, and copy about starting the stream names the program in use.

Optional extras stay out of the first run. The phone panel is offered once on the Live screen after the first live ends.

### About

About says which version is in use and whether there is a newer one, and a check that failed never reads as being up to date. Its one brass card is for saying what broke or what is missing: it shows the technical lines that go along, says that the message becomes public and continues on GitHub with everything filled in. The links to people and pages stay small at the end.

### Report Story

The list opens with the latest stream by its title, its numbers next to what is usual on the channel and its audience curve. The earlier ones follow as rows, already in view, and the search reads the title, the game, the platform and the date.

A report shows a whole stream in one screen: the title, one row of numbers, the audience and the moments beside it. Picking a moment moves the chart, and the video when there is one. A percentage appears only on a gain; drops are told in the comparison, further down. Every download sits behind one button, and no number is told twice.

### Replay

The synced player opens from its own line and keeps video, timeline and controls as the protagonist. Chat moves to a side column, as tall as the player, only at 1280px; below that, it stacks. Timeline and volume accept the keyboard, controls expose accessible names, a missing recording gets its own state, and sync adjustments only appear when needed.

### Clips

One clip takes the place of the report: the picture, a strip of the recording with an end to drag on each side, and the button that saves it. The ends show the instant they are at while they move. Vertical adds the frame to drag over the picture and how it comes out beside it. Several clips open in a dialog, with a picture for each and the same strip for the one that is picked. What failed is told on its own row, and the room on the disk only when it is missing.

### Motion

Button transitions take 75ms; screen entry takes 110ms with `easeOut`. The live pulse (1.4s), the mascot (2.4s) and the marquee (14s) only appear where state or brand justify them. `prefers-reduced-motion` shortens transitions and removes infinite animations.

## Do's and Don'ts

### Do:

- **Do** reserve brass for orientation and the main action, tomato for call-outs and the semantic colors for state.
- **Do** build hierarchy with size, solid fill, space and one selective dry shadow.
- **Do** keep one protagonist per viewport and the editorial order of reports.
- **Do** treat problems as a secondary technical insight, after the story of the stream.
- **Do** compute wide layouts in the space left after the fixed 16rem sidebar.
- **Do** provide visible focus, AA contrast, keyboard support, reduced motion and text that names the state.
- **Do** show loading, empty, error, missing replay and unavailable control as distinct, honest states.

### Don't:

- **Don't** introduce glow, glass, blur, generic gradients or ambient shadow.
- **Don't** outline every panel; tonal surfaces are the default grouping.
- **Don't** turn every block into a floating card, every shape into a pill or every section into a metrics grid.
- **Don't** open the technical instrumentation before the story of the stream or leave rare adjustments permanently exposed.
- **Don't** use failures, drops or negative comparisons as the report headline or the archive summary.
- **Don't** use Baloo 2 for dense paragraphs or Inter in place of the voice of protagonist titles.
- **Don't** rely only on color, hover or animation to convey meaning or operation.
