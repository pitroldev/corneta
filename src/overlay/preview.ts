/** Draws an overlay inside the app with the very modules the OBS page runs. */
import type { Locale } from "../lib/i18n/locale";
import type { AlertKind } from "../lib/types";
import { createAlerts } from "./alerts";
import { createChat } from "./chat";
import type { Setting } from "./code/frame";
import {
  createCodedChat,
  createCodedCounter,
  createCodedHighlight,
} from "./code/views";
import { createCounter, type StreamCounter } from "./counter";
import { el } from "./dom";
import { loadFonts, needsFontFiles } from "./fonts";
import { createHighlight } from "./highlight";
import { filesOf, type Surface } from "./look";
import type { FullLook } from "./options";
import {
  createShelf,
  hangPictures,
  type MediaSource,
  type Shelf,
} from "./media";
import { enter, leave } from "./motion";
import type { AlertRules } from "./saved";
import {
  sampleAlert,
  sampleChat,
  sampleCounters,
  sampleHighlight,
} from "./samples";
import {
  alertOptions,
  chatOptions,
  counterOptions,
  highlightOptions,
  looksIn,
  wornLook,
  type OverlaySettings,
} from "./settings";
import { wordsIn } from "./words";

export interface Replay {
  /** Which alert to show; without one, the same as before. */
  kind?: AlertKind;
  /** With an amount large enough to change it. */
  big?: boolean;
  /** Leaves out the sound. */
  quiet?: boolean;
}
export interface Preview {
  /** `counters` are the streamer's own, for the counter to show. */
  update(settings: OverlaySettings, counters?: readonly StreamCounter[]): void;
  /** Plays the entrance again, with the sound and the party an alert has. */
  replay(options?: Replay): void;
  /** Shows how it leaves the screen and brings it back. */
  exit(): void;
  remove(): void;
}

export interface PreviewSize {
  /** Stream pixels the preview stands for; the drawing shrinks to the host's width. */
  width: number;
  height: number;
}
export interface PreviewOptions extends PreviewSize {
  /**
   * For a small drawing: one short example as large as it fits, wherever it goes on the screen. What
   * never stops only moves under the mouse, or dozens of them would keep the computer busy.
   */
  card?: boolean;
  /** Where the streamer's own pictures and sounds come from. */
  media?: MediaSource;
}
export const SCREEN = 1920;
/** What enters and leaves, on every overlay. */
const BOXES = ".msg.ov-box, .alert.ov-box, .card.ov-box, .counter.ov-box";
/** What a card has to show whole, with a look or without one. */
const WHOLE = ".msg, .list.ov-box, .alert, .card, .counter";
/** Around it, for shadows and the tip of a balloon. */
const AIR = 16;
/** Narrow enough for what goes from side to side to keep its letters large. */
const CARD_WIDTH: Record<Surface, number> = {
  chat: 330,
  alerts: 420,
  highlight: 420,
  counter: 640,
};

/** Shows how the boxes in `body` leave the screen, and brings them back. */
function leaveAndReturn(body: HTMLElement, look: FullLook) {
  for (const box of body.querySelectorAll<HTMLElement>(BOXES)) {
    const going = leave(box, look);
    going.onfinish = () =>
      setTimeout(() => {
        going.cancel();
        enter(box, look);
      }, 350);
  }
}

interface Views {
  surface: Surface;
  body: HTMLElement;
  lang: Locale;
  /** Stream pixels from side to side. */
  width: number;
  card?: boolean;
  shelf?: Shelf;
  /** Lets code of the streamer run, which only a page of its own can. */
  setting?: Setting;
  /** The code draws the overlay instead of Corneta. */
  coded?: boolean;
}

/** The overlay with something in it to look at. */
export function views({
  surface,
  body,
  lang,
  width,
  card,
  shelf,
  setting,
  coded,
}: Views): Omit<Preview, "remove"> {
  const say = wordsIn(lang);
  const code = coded ? setting : undefined;
  let worn: FullLook | null = null;
  const comeAndGo = () => {
    if (worn) leaveAndReturn(body, worn);
  };
  switch (surface) {
    case "chat": {
      const own = code && createCodedChat(code);
      const chat = own ?? createChat(body, lang);
      const samples = sampleChat(say).filter(
        (_, i) => !card || i === 0 || i === 2,
      );
      let filled = false;
      return {
        exit: own?.exit ?? comeAndGo,
        update(settings) {
          worn = wornLook(settings, surface);
          // Fading would leave the preview empty.
          const options = chatOptions({ ...settings, overlayChatFadeSecs: 0 });
          // A small stage is a corner of the screen seen from up close.
          if (options.look)
            options.look.width = Math.min(
              100,
              (options.look.width * SCREEN) / width,
            );
          chat.style(options);
          if (!filled) chat.snapshot(samples);
          filled = true;
        },
        replay() {
          chat.reset();
          samples.forEach((line, i) =>
            setTimeout(() => chat.push(line), i * 260),
          );
        },
      };
    }
    case "alerts": {
      const alerts = createAlerts(body, lang, shelf, setting);
      let kind: AlertKind = "tip";
      let big = false;
      let rules: AlertRules<FullLook> = {};
      let drawn: string | undefined;
      const example = () => sampleAlert(kind, say, rules[kind], big);
      /** What only a new alert can show. */
      const content = () =>
        JSON.stringify([
          example().amount,
          rules[kind]?.image,
          big && rules[kind]?.big?.image,
        ]);
      return {
        exit: () => alerts.exit() || comeAndGo(),
        update(settings) {
          worn = wornLook(settings, surface);
          const options = alertOptions(settings);
          rules = options.rules;
          alerts.style(options);
          if (content() !== drawn) alerts.hold(example(), "still");
          drawn = content();
        },
        replay({ kind: next = kind, big: large, quiet } = {}) {
          big = large ?? (next === kind && big);
          kind = next;
          drawn = content();
          alerts.hold(example(), quiet ? "quiet" : "aloud");
        },
      };
    }
    case "highlight": {
      const own = code && createCodedHighlight(code);
      const highlight = own ?? createHighlight(body);
      const sample = sampleHighlight(say, card);
      let filled = false;
      return {
        exit: own?.exit ?? comeAndGo,
        update(settings) {
          worn = wornLook(settings, surface);
          highlight.style(highlightOptions(settings));
          if (!filled) highlight.hold(sample, false);
          filled = true;
        },
        replay: () => highlight.hold(sample, true),
      };
    }
    case "counter": {
      const own = code && createCodedCounter(code);
      const counter = own ?? createCounter(body);
      let samples: readonly StreamCounter[] = [];
      return {
        exit: own?.exit ?? comeAndGo,
        update(settings, counters) {
          worn = wornLook(settings, surface);
          samples = counters?.length ? counters : sampleCounters(say);
          if (card) samples = samples.slice(0, 1);
          counter.style(counterOptions(settings));
          counter.draw(samples);
        },
        replay() {
          counter.reset();
          counter.draw(samples);
          setTimeout(
            () =>
              counter.draw(
                samples.map((c, i) => (i ? c : { ...c, value: c.value + 1 })),
              ),
            700,
          );
        },
      };
    }
  }
}

export function mountPreview(
  host: HTMLElement,
  surface: Surface,
  lang: Locale,
  options: PreviewOptions,
): Preview {
  const { height, card, media } = options;
  const shelf = media && createShelf(media, { inlineImages: true });
  /** The alerts' shelf only keeps what alerts use. */
  const pictures = media && createShelf(media, { inlineImages: true });
  const width = card ? CARD_WIDTH[surface] : options.width;
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.replaceChildren();
  const body = el("div");
  // The pointer belongs to whatever the preview is in: a card to press, or the stage to drag.
  body.setAttribute(
    "style",
    `all:initial;position:absolute;top:0;left:0;width:${width}px;height:${height}px;overflow:hidden;transform-origin:0 0;pointer-events:none;` +
      `--vw:${width / 100}px;font-family:"Baloo 2","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased`,
  );
  root.append(body);
  const watched = new WeakSet<Element>();
  let lively = !card;
  const wake = (on: boolean) => () => {
    lively = on;
    for (const motion of body.getAnimations({ subtree: true }))
      if (on) motion.play();
      else motion.pause();
    drawings();
  };
  /** Colours that run along a line move by a clock of their own. */
  const drawings = () => {
    for (const rim of body.querySelectorAll<SVGSVGElement>(".ov-rim"))
      if (lively) rim.unpauseAnimations();
      else rim.pauseAnimations();
  };
  const [stir, rest] = [wake(true), wake(false)];
  if (card) {
    host.addEventListener("pointerenter", stir);
    host.addEventListener("pointerleave", rest);
  }
  const fit = () => {
    const room = host.clientWidth;
    const shown = card ? [...body.querySelectorAll(WHOLE)] : [];
    if (!shown.length) {
      body.style.transform = `scale(${room / width})`;
      return;
    }
    // Letters that arrive late change the size of what is inside.
    for (const box of shown)
      if (!watched.has(box)) {
        watched.add(box);
        resize.observe(box);
      }
    for (const motion of body.getAnimations({ subtree: true }))
      if (Number.isFinite(motion.effect?.getComputedTiming().endTime))
        motion.finish();
      else if (!lively) motion.pause();
    drawings();
    // Without any transform, what is fixed inside would be placed against the window.
    body.style.transform = "scale(1)";
    const { left, top } = body.getBoundingClientRect();
    const boxes = shown.map((box) => box.getBoundingClientRect());
    const x = Math.min(...boxes.map((box) => box.left)) - left - AIR;
    const y = Math.min(...boxes.map((box) => box.top)) - top - AIR;
    const w = Math.max(...boxes.map((box) => box.right)) - left + AIR - x;
    const h = Math.max(...boxes.map((box) => box.bottom)) - top + AIR - y;
    const tall = host.clientHeight;
    const scale = Math.min(room / w, tall / h);
    body.style.overflow = "visible";
    body.style.transform = `translate(${(room - w * scale) / 2 - x * scale}px,${(tall - h * scale) / 2 - y * scale}px) scale(${scale})`;
  };
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  fit();
  const view = views({ surface, body, lang, width, card, shelf });
  return {
    replay: view.replay,
    exit: view.exit,
    update(given, counters) {
      // Code of the streamer never runs inside the app's own window.
      const settings = { ...given, overlayCode: undefined };
      const looks = looksIn(settings, surface);
      // Font rules inside a shadow root are ignored, so they load into the app's own document.
      if (looks.some(needsFontFiles)) loadFonts();
      if (pictures) hangPictures(body, looks.flatMap(filesOf), pictures.open);
      view.update(settings, counters);
      if (card) fit();
    },
    remove() {
      resize.disconnect();
      host.removeEventListener("pointerenter", stir);
      host.removeEventListener("pointerleave", rest);
      root.replaceChildren();
    },
  };
}
