---
name: Corneta
description: Your stream on every platform. For free.
colors:
  ink: "#17110a"
  ink-muted: "#55462f"
  ink-faint: "#6b593c"
  ink-raised: "#2b2218"
  paper: "#fff3da"
  paper-raised: "#fffaf0"
  paper-sunk: "#f7e6c4"
  paper-line: "#d8c294"
  ink-on-dark: "#fff3da"
  muted-on-dark: "#d0bf9f"
  faint-on-dark: "#a08d70"
  line-on-dark: "#453827"
  brass: "#ffb323"
  tomato: "#ff4a2b"
  tomato-ink: "#b5290f"
  live: "#e4002b"
  x: "#17110a"
  tiktok: "#25f4ee"
  kick: "#53fc18"
  instagram: "#ff3d8b"
  youtube: "#ff0000"
  facebook: "#1877f2"
  twitch: "#9146ff"
typography:
  display:
    fontFamily: "var(--font-baloo), 'Segoe UI', system-ui, sans-serif"
    fontSize: "min(8.3vw, 15.4svh)"
    fontWeight: 800
    lineHeight: 0.86
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "var(--font-baloo), 'Segoe UI', system-ui, sans-serif"
    fontSize: "min(7.2vw, 13.6svh)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.03em"
  title:
    fontFamily: "var(--font-baloo), 'Segoe UI', system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.95vw, 2.125rem)"
    fontWeight: 800
    lineHeight: 1.05
  body:
    fontFamily: "var(--font-inter), 'Segoe UI', system-ui, sans-serif"
    fontSize: "clamp(1rem, 1.25vw, 1.25rem)"
    fontWeight: 500
    lineHeight: 1.4
  reading:
    fontFamily: "var(--font-inter), 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.78
  action:
    fontFamily: "var(--font-baloo), 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
  cap:
    fontFamily: "var(--font-baloo), 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    lineHeight: 1
  pill:
    fontFamily: "var(--font-inter), 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.72rem"
    fontWeight: 850
    lineHeight: 1
rounded:
  none: "0px"
  app: "12px"
  dot: "50%"
spacing:
  page: "clamp(16px, 2.8vw, 48px)"
  header: "64px"
  cap: "46px"
components:
  button-primary:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "62px"
  button-primary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-header:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 18px"
    height: "44px"
  button-demo:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 30px"
    height: "72px"
  bar-cap:
    textColor: "{colors.ink}"
    typography: "{typography.cap}"
    rounded: "{rounded.none}"
    padding: "0 8px 0 14px"
    height: "46px"
  bar-pill:
    backgroundColor: "{colors.live}"
    textColor: "#ffffff"
    typography: "{typography.pill}"
    rounded: "{rounded.none}"
    padding: "0 9px 0 8px"
    height: "22px"
  highlight:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.brass}"
    rounded: "{rounded.none}"
    padding: "0.08em 0.18em 0.05em 0.15em"
---

# Design System: Corneta

## Design file policy

This document guides the site's visual work; the styles and components in `app/` implement the
interface. [PRODUCT.md](PRODUCT.md) defines what the product may claim. To implement changes, check
this document and the code first. The design tool is not required to contribute, test or build, and
its state is not versioned.

## Overview

**Creative North Star: "Seven bars, one stream"**

The site is a TV test card. Each of its seven color bars is a platform, always in the same order:
X, TikTok, Kick, Instagram, YouTube, Facebook, Twitch. The picture behind them is one stream, and
each bar shows its own slice of it, which is what Corneta does.

On the home page the same seven bars go down with the reader. They leave one section, cross the
page and settle in the next one with another job: slices of a live picture, rows of the app, chat
columns, letters of a word, books on a shelf. On phones and tablets they do not travel: each section
has its own seven. The sections are demonstrations to use, not illustrations to look at. Press the
button and all seven go on air; tap one and only that one drops.

Everything is flat: solid color, square corners and the brand's own letters. The interface of the
app may look like the app, with its rounded corners, because it shows a real thing.

**Key Characteristics:**

- Seven bars, one order, one color per platform, on every page.
- Cream paper, ink type. Dark sections are whole blocks of the same ink.
- Headings big enough to share the first screen with nothing but the demonstration.
- The letters of the brand: Baloo 2 speaks, Inter explains.
- Motion belongs to the bars. Everything else is still.
- The copy says what happens and what it costs, in the [voice and tone guide](../docs/VOICE-AND-TONE.md).

## Colors

### Primary

- **Ink** (`#17110a`): text, dark sections, the header button and the X bar.
- **Paper** (`#fff3da`): the ground of every page.

### Secondary

- **Brass** (`#ffb323`): the brand color. Emphasis inside headings, BE RIGHT BACK, the button that
  runs a demonstration, the current item.
- **Tomato** (`#ff4a2b`): the main action, which is downloading or going live. **Tomato Ink**
  (`#b5290f`) is the same color with enough contrast for text on paper.

### Platforms

The seven colors belong to the platforms. They are used for a bar, a chip with the platform's
logo or the strip with all seven, and never to decorate something else. Text on TikTok, Kick and
Instagram is ink; on X, YouTube, Facebook and Twitch it is white.

### State

- **Live** (`#e4002b`, white text): on air.
- **Ink** pill: down or muted.
- **Brass** pill: connecting, on break or replaying.

### Neutral

- **Muted Ink** (`#55462f`) and **Faint Ink** (`#6b593c`): secondary text on paper.
- **Raised Paper** (`#fffaf0`), **Sunk Paper** (`#f7e6c4`) and **Paper Line** (`#d8c294`): cards,
  quiet panels and separators on the reading pages.
- **Cream** (`#fff3da`), **Muted Cream** (`#d0bf9f`) and **Faint Cream** (`#a08d70`): text on ink.
  **Raised Ink** (`#2b2218`) and **Line on Dark** (`#453827`) separate things there.

### Named Rules

**The Two Jobs Rule.** Tomato asks for a click that downloads or goes live. Brass is emphasis.

**The Borrowed Color Rule.** If something is purple, it is about Twitch.

## Typography

**Display:** Baloo 2, the letter of the logo and of the app. It is for what speaks out loud:
headings, buttons, platform names and the words the bars spell. **Text:** Inter, for everything
that has to be read. Share images use the static WOFF files of both families, because the image
renderer reads neither variable fonts nor WOFF2.

### Hierarchy

- **Display** (Baloo 2 800, `min(8.3vw, 15.4svh)`, 0.86, -0.03em): the promise in the hero. On phones
  it takes the width of the screen.
- **Headline** (`.b-h2`, same voice, up to `min(7.2vw, 13.6svh)`; `10.4vw` on phones): one per
  section, in two short lines. The second line usually sits on a highlight.
- **Title** (Baloo 2 800): items inside a section and every heading of the reading pages.
- **Body** (Inter 500, `clamp(16px, 1.25vw, 20px)`, 1.4): one or two sentences under a headline.
- **Reading** (Inter 500, `17px`, 1.78): articles and legal pages, at most 72 characters per line.

Baloo 2 sits high in its line, so a block of color behind it needs more padding above than below.

Sizes follow the smaller side of the window. A headline and its demonstration fit one screen
together, buttons included, even on a small laptop.

### Named Rules

**The Brand Letter Rule.** The name is always written in Baloo 2, beside or without the mark, and
neither is ever stretched or redrawn.

**The Highlight Rule.** Emphasis in a heading is a solid block behind the words, in ink, brass or
cream. It also keeps the words readable when a bar passes behind them.

**The No Label Rule.** Nothing sits above a headline: no eyebrow, no number, no category. Capitals
are for the names of controls (GO LIVE, BE RIGHT BACK) and for the state of a stream.

## Layout

The page margin is `clamp(16px, 2.8vw, 48px)`; there is no central column on the home page.
Demonstrations use the whole width and most of the height of the window, and the copy sits on them
or beside them. Reading pages use a shell of at most 1220px.

The header is 64px tall (60px on phones), cream, and stays at the top. Below 1100px the links move
into a menu that opens over the full width of a phone. Below 440px the motion button is in that menu
too, which leaves room for the name of the app.

On a phone the home page has a layout of its own, in `app/_bars/phone.css`. Every section goes in the
same order: heading, one or two sentences, demonstration, the control that changes it and, last, the
small print. That order is what lets a visitor who only scrolls know what each picture is about.
All headings have one size there, and all sentences have another (17px). What a phone cannot use or
does not need stays out: the hotkeys, the downloads for the computer, the index of the video and most
of the receipt, which unfolds.

The order of the home page: hero, how it works, the video, one platform drops, BE RIGHT BACK, chat,
chat over the game, overlay styles, phone, vertical video and clips, recap, upload, price,
questions, download. The hero names the result, the price and the download before any
demonstration.

## The bars

| Section                  | What the bars are                                                  |
| ------------------------ | ------------------------------------------------------------------ |
| Hero                     | A staircase, each step a slice of the streamer                     |
| How it works             | Rows of the app window, entering one by one after GO LIVE          |
| Video                    | The test card behind the player                                    |
| One drops                | A wall; the bar that is tapped falls and comes back                |
| BE RIGHT BACK            | Seven pieces of the pause screen                                   |
| Chat                     | Three columns with messages, which land in one window              |
| Chat over the game       | The stream without the chat, beside the streamer's screen with it  |
| Overlay styles           | The stream, which changes style from bar to bar                    |
| Phone                    | A meter that follows the voice; each key of the phone changes them |
| Vertical video and clips | A wide picture and a standing one, with a frame to drag            |
| Recap                    | A chart of the days that closes into the poster of the month       |
| Upload                   | Books on a shelf; the bookend is the upload of the visitor         |
| Price                    | The words DE GRAÇA / FOR FREE / NO PAGAS, over the receipt         |
| Questions                | The test card behind the heading, still while someone reads        |
| Download                 | The name of the app; each letter plays a note                      |

`app/_bars/engine.ts` moves them. A section declares a dock with `data-dock`, one slot per platform
(`data-bar`) and, for pictures, a `data-frame` where the whole image would sit. The slots are plain
CSS, and the engine measures them on every frame. The attributes a dock accepts are listed at the
top of that file.

A bar shows footage or a picture that the demonstration draws over it with `useScene`: the webcam in
a corner, the counter, the chat in one of the app's styles, the pause screen. Whatever has to be
seen whole goes in the part that `data-view` marks, because bars and captions cover the rest.

When the bars spell a word, each one is as wide as its letter, so the word reads as the font would
write it. The widths are in `app/_bars/letters.ts`; a new word needs the widths of its letters there.

To paint early on a slow phone, the page first lays out only the hero and the section after it. The
engine unfolds the others right away, one at a time.

Below 1000px (`--stacked`) the engine keeps a few sets of seven bars and sends one to each section
that is up to a screen away. Bars that are still out of sight are painted once, so a section is
complete when it shows up, even if the finger scrolls faster than the phone draws. A set never paints
outside its section.

### Named Rules

**The Rest Rule.** Bars rest while one section fills the screen and travel only while two share it.
Below 1000px copy and demonstration are one under the other, a bar on a trip would cross both, and so
none of them travels.

**The Solid Ground Rule.** Text that a bar can pass behind sits on a solid block. On a phone nothing
passes behind the text, and a block there is only emphasis.

**The One Thing Rule.** On a phone each screen shows one idea and moves one thing. A demonstration
starts when it reaches the middle of the screen and does not repeat what the visitor just saw.

**The One Picture Rule.** Bars that show the stream are windows onto a single frame, so the picture
lines up across all of them.

## Elevation & Depth

There is none: no shadows, blur, gradients, glass or perspective. Things are in front because they
cover what is behind. The site does not use 3D. The solid edge under the mark is part of the logo.

## Shapes

Square corners. The exceptions are the mark of the brand, a drawing of the app or of a phone (12px
windows, 7px rows) and status dots. Nothing is tilted, except the mark, the board of the pause
screen, as the app draws it, and a book that does not fit on the shelf.

## Components

### Buttons

- **Primary:** tomato with ink text, 62px, and the icon of the visitor's system. It turns ink on
  hover. On Windows it leads to the Microsoft Store and the installer is a link beside the other
  systems. On a phone, sending the link to the computer comes first.
- **Header:** ink, 44px. It is the only button in the header.
- **Demonstration:** brass, 72px, with the verb of what it does (“Reopen OBS”). On phones it is right
  under the picture that it changes.
- **Link:** underlined, 2px. The background turns brass on hover.
- **Focus:** 3px outline, 3px away, in ink on paper and in brass on ink (`--focus`).
- **Touch:** a control that keeps the visitor on the page has its hover color inside
  `@media (hover: hover)`, because a phone keeps that color on after the tap. Links outside running
  text have 44px to touch.

### Inner pages

Guides, articles, help, search, download and legal pages share the cream header, a strip with the
seven colors under it, and square cards on raised paper. Collection pages open with the staircase in
flat color (`BarSteps`). The 404 page is seven full bars with the message in the three languages. On
phones the breadcrumb of an article stops before the title, which is right below it.

### Share images

Cream ground, heading in ink, price in ink and brass, and the staircase with the seven logos.
Article cards use the title of the article.

## Motion

- The scroll moves the bars; it never moves the page. There is no smooth scrolling and no pinned
  section that takes the wheel away.
- The receipt comes out of the printer with the scroll too, through a CSS scroll timeline. In a
  browser without them it is already out.
- Demonstrations play by themselves once they are seen and stop when the visitor takes over.
- The header has a button that stops everything that moves by itself. It starts pressed when the
  system asks for reduced motion; bars then stay in their sections and pictures are still.
- Video plays only on screen and only when visible. Nothing makes a sound before a click.
- Without JavaScript the slots are the bars: every section keeps its text, its colors and the names
  of the platforms, and the video is a native `<video>`.

## Honesty

- The streamers in the bars are AI-generated footage and are labeled as a simulation. The game they
  play does not exist.
- Demonstrations only do what the app does. The upload numbers come from the same presets as the
  app, and a test compares them with `../src/lib/estimates.ts`.
- The chat, the alert and the counter in the overlay styles are not drawn for the page. The app's own
  overlay code (`../src/overlay/`) renders them over a transparent background, one sheet per style
  and language (`public/images/lp/<locale>/look-<style>.webp`, cells in `lib/looks.ts`). Redo the
  sheets when those styles change. A test compares their names and the number of styles with the app.
- The recap posters are the pictures the app exports, with the data of the contributor demo.
- Chat over the game says next to the headline what macOS and Linux cannot hide from the stream.
- The limit goes next to the promise: if the whole internet drops, the stream drops.
- TikTok, Instagram and X are marked as experimental.

## Do's and Don'ts

### Do:

- **Do** keep the order and the colors of the bars everywhere.
- **Do** let the visitor use the feature before reading about it.
- **Do** give each section one headline, one or two sentences and one demonstration.
- **Do** check every section at 1366×650, 1440×810, 1920×950 and 820×1180, and on phones with the bars
  of the browser open: 390×664, 320×568 and 844×340.
- **Do** test with the keyboard, with reduced motion and without JavaScript.

### Don't:

- **Don't** use 3D, shadows, gradients, glow or glass.
- **Don't** round corners outside a drawing of the app or of a phone.
- **Don't** use a platform color for something that is not that platform.
- **Don't** put a label, a number or an icon above a heading.
- **Don't** build a grid of identical icon, title and text cards.
- **Don't** invent metrics, testimonials or customer logos: there are none.
- **Don't** show a feature that is turned off by a feature flag (the co-stream “Table” is out) or that
  has not been released.
- **Don't** organize the page by internal QA status (“validated”, “pending”). The caveat goes with
  the item, in the words of the person using it.
