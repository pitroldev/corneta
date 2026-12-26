/** Small examples of what one value of an option does, for the lists in the style editor. */
import { backdrop } from "./backdrop";
import boxCss from "./box.css?inline";
import { palette } from "./color";
import { createCounter } from "./counter";
import { decorRoom } from "./decor";
import { addStyle, el } from "./dom";
import { completeLook, type Surface } from "./look";
import { enter, idle, leave } from "./motion";
import type { FullLook, Look, LookKey } from "./options";
import { applyStyle, createPainter } from "./paint";
import { celebrate, isSlow } from "./party";
import { dance, nameOf } from "./person";
import { reveal } from "./reveal";

export interface Demo {
  /** Moves for as long as somebody is looking at it. */
  play(): void;
  rest(): void;
  remove(): void;
}
/** What the example does again and again; whatever never stops needs nothing here. */
interface Act {
  again?(): void;
  every?: number;
  stop?(): void;
}
interface Example {
  look: Look;
  surface?: Surface;
  draw(body: HTMLElement, look: FullLook, value: string): Act;
}

/** Say the same in every language. */
const CHEER = "GG!";
const WORDS = "GG WP!";
const WORD = "Corneta";
const EVERY = 1500;

const BOX: Look = {
  fill: "accent",
  opacity: 100,
  shape: "box",
  radius: 9,
  padX: 15,
  padY: 4,
  weight: 800,
  shadow: "none",
};
const LETTERS: Look = {
  shape: "none",
  weight: 800,
  nameWeight: 800,
  shadow: "none",
  before: "",
  after: "",
};

function draw(
  body: HTMLElement,
  look: FullLook,
  inside: Node | string,
): HTMLElement {
  const painter = createPainter(look, "chat");
  const style = painter.box();
  const box = el("div", "ov-box");
  applyStyle(body, painter.root);
  applyStyle(box, style);
  box.append(...backdrop(box, painter, style), el("span", "", inside));
  body.append(box);
  return box;
}

const boxed = (
  more: Look = {},
  act: (box: HTMLElement, look: FullLook) => Act | void = () => {},
): Example => ({
  look: { ...BOX, ...more },
  draw: (body, look) => act(draw(body, look, CHEER), look) ?? {},
});

const named = (more: Look = {}): Example => ({
  look: { ...LETTERS, name: "accent", ...more },
  draw(body, look) {
    draw(body, look, nameOf(WORD, look, { special: true }));
    return {};
  },
});

const dancing: Example = {
  look: LETTERS,
  draw(body, look, move) {
    const thing = el("i", "", "⭐");
    thing.style.cssText = "display:inline-block;font:normal 24px var(--emoji)";
    draw(body, look, thing);
    dance([thing], move);
    return {};
  },
};

/** Stands for a party before it starts. */
const SIGNS: Record<Exclude<FullLook["party"], "none">, string> = {
  confetti: "🎊",
  ribbons: "🎀",
  sparks: "✨",
  fireworks: "🎆",
  shock: "💥",
  stars: "⭐",
  bolts: "⚡",
  coins: "💰",
  money: "💸",
  hearts: "💜",
  balloons: "🎈",
  bubbles: "🧼",
  notes: "🎵",
  emoji: "😄",
  rain: "🌧️",
  snow: "❄️",
  petals: "🌸",
  leaves: "🍂",
  bats: "🦇",
};
/** The screen of the stream, and how much of its height fits in an example. */
const SCREEN = 640;
const CLOSE = 420;

const partying: Example = {
  look: { ...BOX, partyAmount: 50, partySize: 130 },
  draw(body, look) {
    if (look.party === "none") return {};
    const sign = el("div", "", SIGNS[look.party]);
    sign.style.cssText =
      'font:24px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    const stage = el("div");
    const scale = body.clientWidth / SCREEN || 1;
    stage.style.cssText = `position:absolute;top:0;left:0;width:${SCREEN}px;height:${body.clientHeight / scale}px;transform-origin:0 0;transform:scale(${scale})`;
    const box = el("div");
    box.style.cssText = `position:absolute;left:35%;top:34%;width:30%;height:32%;border-radius:20px;background:${look.accent};visibility:hidden`;
    stage.append(box);
    body.append(sign, stage);
    let stop = () => {};
    const seen = (playing: boolean) => {
      sign.style.visibility = playing ? "hidden" : "visible";
      box.style.visibility = playing ? "visible" : "hidden";
    };
    return {
      every: 3400,
      again() {
        stop();
        stop = celebrate(
          stage,
          look,
          box,
          {
            colors: [...palette(look.accent, look.accent2), "#ffffff"],
            emoji: "🎉",
          },
          { tall: CLOSE, late: isSlow(look.party) ? 1 : 0 },
        );
        seen(true);
      },
      stop() {
        stop();
        seen(false);
      },
    };
  },
};

const counting: Example = {
  look: {
    counterLayout: "plain",
    shape: "none",
    numberColor: "accent",
    size: 50,
  },
  surface: "counter",
  draw(body, look) {
    const counter = createCounter(body);
    counter.style({ position: "", scale: "sm", look, coded: null });
    Object.assign(body.querySelector<HTMLElement>("#stage")!.style, {
      position: "static",
      padding: "0",
    });
    let value = 7;
    const show = () =>
      counter.draw([{ id: "demo", name: "", icon: "star", value }]);
    show();
    return {
      every: 900,
      again() {
        value = value === 9 ? 7 : value + 1;
        show();
      },
    };
  },
};

const EXAMPLES: Partial<Record<LookKey, Example>> = {
  enter: boxed({}, (box, look) => ({ again: () => void enter(box, look) })),
  leave: boxed({}, (box, look) => ({
    again() {
      const going = leave(box, look);
      going.onfinish = () => setTimeout(() => going.cancel(), 250);
    },
  })),
  idle: boxed({}, (box, look) => idle(box, look)),
  textIn: {
    // Two words are over in no time at the usual pace.
    look: { ...LETTERS, textSpeed: 50 },
    draw(body, look) {
      const text = draw(body, look, WORDS).lastElementChild as HTMLElement;
      return { again: () => reveal([text], look) };
    },
  },
  fillMotion: boxed({ padX: 26, gradient: "accent2" }),
  borderMotion: boxed({
    fill: "dark",
    padX: 22,
    border: 3,
    borderColor2: "accent2",
  }),
  gloss: boxed({ padX: 24, padY: 7, glossStrength: 80 }),
  decor: boxed({ padX: 20, decorSize: 90 }, (box, look) => {
    // What stands over or under the box counts when it is centred.
    const [over, under] = decorRoom(look);
    box.style.margin = `${over}em 0 ${under}em`;
  }),
  nameMotion: named(),
  nameStyle: named(),
  namePaint: named(),
  iconMotion: dancing,
  stickerMotion: dancing,
  emoteMotion: dancing,
  roleMotion: dancing,
  numberMotion: counting,
  party: partying,
};
/** Letters are filled the same way wherever they are. */
const SAME: Partial<Record<LookKey, LookKey>> = {
  inkPaint: "namePaint",
  numberPaint: "namePaint",
};

export const hasDemo = (key: LookKey): boolean =>
  (SAME[key] ?? key) in EXAMPLES;

export function mountDemo(
  host: HTMLElement,
  key: LookKey,
  value: string,
): Demo {
  const like = SAME[key] ?? key;
  const { look, surface = "chat", draw } = EXAMPLES[like]!;
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const body = el("div");
  // Pieces come and go while it moves, and a press on one that is gone would be no click.
  body.setAttribute(
    "style",
    "all:initial;position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;pointer-events:none;" +
      'font:800 15px/1.2 "Baloo 2","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased',
  );
  root.replaceChildren(body);
  addStyle(body, boxCss);
  const act = draw(
    body,
    completeLook({ ...look, [like]: value } as Look, surface),
    value,
  );
  let beat: ReturnType<typeof setInterval> | undefined;
  const motions = () => body.getAnimations({ subtree: true });
  const demo: Demo = {
    play() {
      demo.rest();
      for (const motion of motions()) motion.play();
      if (!act.again) return;
      act.again();
      beat = setInterval(act.again, act.every ?? EVERY);
    },
    rest() {
      clearInterval(beat);
      act.stop?.();
      for (const motion of motions())
        if (Number.isFinite(motion.effect?.getComputedTiming().endTime))
          motion.finish();
        else {
          motion.currentTime = motion.effect?.getTiming().delay ?? 0;
          motion.pause();
        }
    },
    remove() {
      clearInterval(beat);
      act.stop?.();
      root.replaceChildren();
    },
  };
  demo.rest();
  return demo;
}
