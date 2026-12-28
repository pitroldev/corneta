import { clamp } from "./math";

// Where the bars are along the page. Everything here is a pure function of the scroll position, so
// jumping to an anchor or scrolling back always lands on the same picture.

/** Scroll positions between which the bars stay put in one dock. */
export interface Rest {
  from: number;
  to: number;
}

/** A stretch of the page, from top to bottom. */
export interface Span {
  top: number;
  bottom: number;
}

export interface Place {
  at: number;
  next: number;
  /** 0 while resting at `at`, up to 1 on arrival at `next`. */
  t: number;
}

/** The shortest trip between two docks, so neighbours that touch still travel. */
const TRIP = 80;

/** Whether any of a stretch is on screen, or as close to it as `margin`. */
export const within = (part: Span, screen: Span, margin = 0) =>
  part.bottom > screen.top - margin && part.top < screen.bottom + margin;

/** Whether enough of a dock is on screen to say the visitor is there: a third of it, or of the screen. */
export const arrived = (dock: Span, screen: Span) =>
  Math.min(dock.bottom, screen.bottom) - Math.max(dock.top, screen.top) >=
  Math.min(dock.bottom - dock.top, screen.bottom - screen.top) / 3;

/**
 * Puts the rests in order without overlaps, and brings the last one within reach of the end of the
 * page: a short page would otherwise stop before the bars arrive.
 */
export function plan(rests: readonly Rest[], end: number): Rest[] {
  const out = rests.map((rest) => ({ ...rest }));
  const last = out.at(-1);
  if (last) {
    last.from = Math.min(last.from, end - 1);
    last.to = Math.max(last.to, last.from);
  }
  for (let i = 1; i < out.length; i++) {
    const [a, b] = [out[i - 1], out[i]];
    if (b.from - a.to >= TRIP) continue;
    const middle = (a.to + b.from) / 2;
    a.to = Math.max(a.from, middle - TRIP / 2);
    b.from = a.to + TRIP;
    b.to = Math.max(b.to, b.from);
  }
  return out;
}

export function locate(rests: readonly Rest[], scroll: number): Place {
  let at = 0;
  while (at < rests.length - 1 && scroll >= rests[at + 1].from) at++;
  const next = Math.min(at + 1, rests.length - 1);
  const t =
    next === at
      ? 0
      : clamp((scroll - rests[at].to) / (rests[next].from - rests[at].to));
  return { at, next, t };
}

/** Each bar leaves a little after the one before it, and all of them arrive by 1. */
export const stagger = (t: number, order: number, spread = 0.34) =>
  clamp(t * (1 + spread) - spread * order);
