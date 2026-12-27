import type { CueId } from "./clips";
import { dice } from "./math";

// The pretend stream the clip desk works on: how loud the chat was, and what got marked.

export interface Moment {
  id: number;
  /** Second of the stream. */
  at: number;
  /** What was happening in the game. */
  cue: CueId;
  /** Messages in three seconds when the chat itself gave the moment away; zero when the streamer marked it. */
  burst: number;
}

/** 2 h 14 min on air. */
export const LENGTH = 8040;

export const MOMENTS: readonly Moment[] = [
  { id: 1, at: 1300, cue: "fall", burst: 41 },
  { id: 2, at: 3492, cue: "fight", burst: 0 },
  { id: 3, at: 5165, cue: "win", burst: 63 },
  { id: 4, at: 7050, cue: "fall", burst: 0 },
];

/** The one the chat went wild for the most. */
export const BEST = MOMENTS[2];

/** How loud the chat was along the stream, 0-1, in equal slices. */
export function noise(slices: number) {
  const random = dice(17);
  return Array.from({ length: slices }, (_, i) => {
    const second = ((i + 0.5) / slices) * LENGTH;
    const calm = 0.1 + random() * 0.13 + 0.05 * Math.sin(second / 420);
    const peak = MOMENTS.reduce((sum, { at, burst }) => {
      const gap = (second - at) / 95;
      return sum + Math.exp(-gap * gap) * (burst ? 0.35 + burst / 105 : 0.2);
    }, 0);
    return Math.min(1, calm + peak);
  });
}

export interface Crop {
  x: number;
  y: number;
  w: number;
}

/** Height of the crop as a fraction of the 16:9 picture, once the camera takes `share` of a 9:16 canvas. */
export const cropHeight = (crop: Crop, share: number) =>
  (16 / 9) * (1 - share) * crop.w * (16 / 9);
