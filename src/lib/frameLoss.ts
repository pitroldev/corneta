/** A glance at the screen would miss a warning that lasts only as long as the loss. */
const BURST_MS = 15_000;
/** One or two lost frames are normal, and nobody watching notices them. */
const BURST_FRAMES = 10;

export interface FrameLoss {
  at: number;
  frames: number;
}

const during = (losses: readonly FrameLoss[], now: number) =>
  losses.filter(({ at }) => now - at < BURST_MS);

/** Keeps the losses of the last seconds, plus this one. */
export const addLoss = (
  losses: readonly FrameLoss[],
  frames: number,
  at: number,
): readonly FrameLoss[] =>
  frames > 0 ? [...during(losses, at), { at, frames }] : losses;

/** Enough frames were lost in the last seconds for someone watching to notice. */
export const losingFrames = (losses: readonly FrameLoss[], now: number) =>
  during(losses, now).reduce((total, { frames }) => total + frames, 0) >=
  BURST_FRAMES;

export const lastLoss = (losses: readonly FrameLoss[] | undefined) =>
  losses?.[losses.length - 1]?.at;
