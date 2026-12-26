/** Brings the words in piece by piece and then puts the original text back, whole. */
import { el, prefersStillness } from "./dom";
import { letters } from "./letters";
import type { FullLook } from "./options";

type Mode = Exclude<FullLook["textIn"], "none">;
interface Step {
  /** Letter by letter, or word by word. */
  by: "letter" | "word";
  frames(k: number): Keyframe[];
  ms: number;
  /** Between one piece and the next. */
  gap: number;
  easing?: string;
}

const HIDDEN = { opacity: 0 };
const y = (em: number) => `translateY(${em.toFixed(2)}em)`;

const STEPS: Record<Mode, Step> = {
  type: {
    by: "letter",
    frames: () => [HIDDEN, HIDDEN],
    ms: 1,
    gap: 34,
  },
  words: {
    by: "word",
    frames: (k) => [{ ...HIDDEN, transform: y(0.35 * k) }, {}],
    ms: 240,
    gap: 80,
    easing: "ease-out",
  },
  rise: {
    by: "letter",
    frames: (k) => [{ ...HIDDEN, transform: y(0.9 * k) }, {}],
    ms: 300,
    gap: 20,
    easing: "cubic-bezier(.18,.9,.28,1.2)",
  },
  drop: {
    by: "letter",
    frames: (k) => [
      { ...HIDDEN, transform: y(-1.5 * k) },
      { opacity: 1, transform: y(0.14 * k), offset: 0.6 },
      { transform: y(-0.05 * k), offset: 0.8 },
      {},
    ],
    ms: 420,
    gap: 22,
    easing: "ease-out",
  },
  pop: {
    by: "letter",
    frames: () => [
      { ...HIDDEN, transform: "scale(0)" },
      { opacity: 1, transform: "scale(1.35)", offset: 0.6 },
      {},
    ],
    ms: 320,
    gap: 22,
    easing: "ease-out",
  },
  slide: {
    by: "word",
    frames: (k) => [
      { ...HIDDEN, transform: `translateX(${(2.2 * k).toFixed(2)}em)` },
      {},
    ],
    ms: 320,
    gap: 60,
    easing: "cubic-bezier(.2,.8,.2,1)",
  },
  wave: {
    by: "letter",
    frames: (k) => [
      HIDDEN,
      { opacity: 1, transform: y(-0.55 * k), offset: 0.35 },
      { transform: y(0.12 * k), offset: 0.7 },
      {},
    ],
    ms: 520,
    gap: 26,
    easing: "ease-in-out",
  },
  spin: {
    by: "letter",
    frames: () => [
      { ...HIDDEN, transform: "rotate(-200deg) scale(.2)" },
      { opacity: 1, offset: 0.5 },
      {},
    ],
    ms: 420,
    gap: 22,
    easing: "ease-out",
  },
  blur: {
    by: "word",
    frames: (k) => [
      { ...HIDDEN, filter: `blur(${(0.4 * k).toFixed(2)}em)` },
      { filter: "blur(0)" },
    ],
    ms: 420,
    gap: 70,
    easing: "ease-out",
  },
  flicker: {
    by: "letter",
    frames: () =>
      [0, 1, 0.1, 0.8, 0.2, 1].map((opacity) => ({
        opacity,
        easing: "steps(1,end)",
      })),
    ms: 420,
    gap: 0,
  },
  decode: { by: "letter", frames: () => [HIDDEN, {}], ms: 60, gap: 24 },
};

/** A longer text comes in by words: every piece is an element of its own while it moves. */
const MOST_LETTERS = 160;
/** However long the text is, it is all there after this. */
const LONGEST = 1400;
const LONG_WORD = 16;
const CIPHER = "#$%&@?!/\\<>+=*01";

interface Pieces {
  units: HTMLElement[];
  /** Puts each piece of text back where it was. */
  restore: (() => void)[];
}

function split(text: Text, by: Step["by"], into: Pieces): void {
  const words = (text.textContent ?? "").split(/(\s+)/);
  const parts = words.map((word): Node | string => {
    if (!word.trim()) return word;
    const bits = by === "word" ? [word] : letters(word);
    const spans = bits.map((bit) => el("span", "ov-bit", bit));
    into.units.push(...spans);
    // A long word still has to break where the box ends.
    if (by === "word" || word.length > LONG_WORD) {
      const loose = el("span", "", ...spans);
      return loose;
    }
    return el("span", "ov-word", ...spans);
  });
  const holder = el("span", "", ...parts.filter((part) => part !== ""));
  text.replaceWith(holder);
  into.restore.push(() => holder.replaceWith(text));
}

function take(node: Node, by: Step["by"], into: Pieces): void {
  if (node.nodeType === 3) {
    if (node.textContent?.trim()) split(node as Text, by, into);
    return;
  }
  const element = node as HTMLElement;
  // A picture, and a name with something drawn on or around it, are one piece each.
  if (element.dataset.whole !== undefined || !element.hasChildNodes()) {
    if (element.tagName === "IMG") return void into.units.push(element);
    const holder = el("span", "ov-bit");
    element.replaceWith(holder);
    holder.append(element);
    into.units.push(holder);
    into.restore.push(() => holder.replaceWith(element));
    return;
  }
  for (const child of [...element.childNodes]) take(child, by, into);
}

const shuffled = () => CIPHER[Math.floor(Math.random() * CIPHER.length)]!;

/** Wrong letters that settle one after the other, each in the room the right one takes. */
function decode(units: readonly HTMLElement[], gap: number, done: () => void) {
  const bits = units.filter(({ tagName }) => tagName !== "IMG");
  const right = bits.map(({ textContent }) => textContent ?? "");
  const wide = bits.map(({ offsetWidth }) => offsetWidth);
  bits.forEach((bit, i) => (bit.style.width = `${wide[i]}px`));
  const start = performance.now();
  let last = 0;
  requestAnimationFrame(function step(now) {
    const settled = (now - start) / gap - 6;
    if (!bits[0]?.isConnected || settled >= bits.length) return done();
    if (now - last > 45) {
      last = now;
      bits.forEach((bit, i) => {
        const text = i <= settled ? right[i]! : shuffled();
        if (bit.textContent !== text) bit.textContent = text;
      });
    }
    requestAnimationFrame(step);
  });
}

export function reveal(parts: readonly HTMLElement[], look: FullLook): void {
  if (look.textIn === "none" || prefersStillness()) return;
  const step = STEPS[look.textIn];
  const size = parts.reduce(
    (sum, part) => sum + (part.textContent ?? "").length,
    0,
  );
  const by = size > MOST_LETTERS ? "word" : step.by;
  const into: Pieces = { units: [], restore: [] };
  for (const part of parts)
    for (const child of [...part.childNodes]) take(child, by, into);
  const { units } = into;
  const restore = () => into.restore.forEach((back) => back());
  if (!units.length) return restore();

  const pace = 100 / look.textSpeed;
  const gap =
    Math.min(by === step.by ? step.gap : step.gap * 3, LONGEST / units.length) *
    pace;
  if (look.textIn === "decode") return decode(units, gap, restore);
  const frames = step.frames(look.strength / 100);
  const plays = units.map((unit, i) =>
    unit.animate(frames, {
      duration: step.ms * pace,
      delay: look.textIn === "flicker" ? Math.random() * 500 * pace : i * gap,
      easing: step.easing,
      fill: "backwards",
    }),
  );
  let left = plays.length;
  for (const play of plays)
    play.onfinish = play.oncancel = () => {
      if (!--left) restore();
    };
}
