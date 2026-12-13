import type { BatchClipSpec } from "../api/types";
import limits from "./limits.json";
export { limits };
export function preflight(clips: readonly BatchClipSpec[]) {
  const invalid = clips.find(
    (c) => !c.slices.length || c.slices.length > limits.maxParts,
  );
  const seconds = Math.floor(
    clips.reduce(
      (ms, clip) =>
        clip.slices.reduce(
          (sum, piece) => sum + Math.max(0, piece.endMs - piece.startMs),
          ms,
        ),
      0,
    ) / 1000,
  );
  return {
    invalid,
    batches: Math.ceil(clips.length / limits.maxClips),
    required: limits.reserveBytes + seconds * limits.bytesPerSecond,
  };
}
