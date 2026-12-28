import type { CutEnd, CutRange } from "./cuts";

/** How much of the recording the strip shows, unless the cut needs more. */
export const STRIP_MS = 90_000;

/** The stretch of the recording that the strip shows. */
export interface StripView {
  fromMs: number;
  toMs: number;
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export function stripAround(
  { startMs, endMs }: CutRange,
  totalMs: number,
): StripView {
  const span = Math.min(totalMs, Math.max(STRIP_MS, (endMs - startMs) * 1.5));
  const fromMs = clamp((startMs + endMs - span) / 2, 0, totalMs - span);
  return { fromMs, toMs: fromMs + span };
}

/** Once an end is let go: room again beyond both, and none of it wasted on a cut that shrank. */
export function settleStrip(
  view: StripView,
  range: CutRange,
  totalMs: number,
): StripView {
  const span = view.toMs - view.fromMs;
  const margin = span * 0.04;
  const crowded =
    (view.fromMs > 0 && range.startMs - view.fromMs < margin) ||
    (view.toMs < totalMs && view.toMs - range.endMs < margin);
  const lost = span > STRIP_MS && (range.endMs - range.startMs) * 4 < span;
  if (!crowded && !lost) return view;
  const next = stripAround(range, totalMs);
  // Rounding may leave it looking crowded at the end of the recording, with nothing to change.
  return next.fromMs === view.fromMs && next.toMs === view.toMs ? view : next;
}

/** While an end is held against its side, the strip reaches further; the longer, the faster. */
export function widenStrip(
  { fromMs, toMs }: StripView,
  end: CutEnd,
  heldMs: number,
  totalMs: number,
): StripView {
  const more = (toMs - fromMs) * (Math.exp(heldMs / 3_000) - 1);
  return end === "start"
    ? { fromMs: Math.max(0, fromMs - more), toMs }
    : { fromMs, toMs: Math.min(totalMs, toMs + more) };
}

/** Where an instant falls on the strip, as a fraction of its width. */
export const placeOn = ({ fromMs, toMs }: StripView, ms: number) =>
  toMs > fromMs ? (ms - fromMs) / (toMs - fromMs) : 0;

/** The stretches that get a picture each. */
export function stripTiles(
  { fromMs, toMs }: StripView,
  count: number,
): StripView[] {
  const each = (toMs - fromMs) / count;
  return Array.from({ length: count }, (_, i) => ({
    fromMs: fromMs + i * each,
    toMs: fromMs + (i + 1) * each,
  }));
}

/** Where the times of both ends go under the strip: they neither overlap nor leave it. */
export function spreadLabels(
  [start, end]: readonly [number, number],
  width: number,
  label: number,
): [number, number] {
  const low = label / 2;
  const high = width - label / 2;
  const a = clamp(start, low, high);
  const b = clamp(end, low, high);
  if (b - a >= label) return [a, b];
  const left = clamp((a + b - label) / 2, low, high - label);
  return [left, left + label];
}
