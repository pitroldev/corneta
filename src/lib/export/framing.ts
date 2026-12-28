import {
  DEFAULT_SPLIT_TOP,
  isSplit,
  splitHeights,
  splitParts,
  ZOOM_MIN,
  type CropRegion,
  type RegionId,
} from "../reframe";
import type { CropBox, Reframe, Target } from "../types";

const WIDTH = 1080;
const HEIGHT = 1920;
export const UPRIGHT_ASPECT = WIDTH / HEIGHT;

export const CENTERED: Reframe = { x: 0.5, y: 0.5, zoom: 1, layout: "single" };
/** The camera over the game, for a recording where no camera was found. */
export const CAMERA_ON_TOP: Reframe = {
  ...CENTERED,
  layout: "split",
  splitRatio: 0.4,
  top: DEFAULT_SPLIT_TOP,
};

/** One piece of the recorded picture and the place it takes in the upright one. */
export interface FramePart extends CropRegion {
  /** Fractions of the height of the upright picture. */
  outTop: number;
  outHeight: number;
}

/**
 * The camera first. Mirrors `layout` in `src-tauri/src/engine/args.rs`, for a recording of any
 * shape: `aspect` is its width over its height.
 */
export function frameParts(reframe: Reframe, aspect: number): FramePart[] {
  const { top, ratio } = splitParts(reframe);
  const heights = isSplit(reframe) ? splitHeights(HEIGHT, ratio) : null;
  const part = (
    id: RegionId,
    { x, y, zoom }: CropBox,
    outHeight: number,
    outTop: number,
  ): FramePart => {
    const out = WIDTH / outHeight;
    const h = heights ? Math.min(zoom, aspect / out) : zoom;
    const w = Math.min(1, (h * out) / aspect);
    return {
      id,
      w,
      h,
      left: x * (1 - w),
      top: y * (1 - h),
      outTop: outTop / HEIGHT,
      outHeight: outHeight / HEIGHT,
    };
  };
  return heights
    ? [
        part("camera", top, heights[0], 0),
        part("main", reframe, heights[1], heights[0]),
      ]
    : [part("main", reframe, HEIGHT, 0)];
}

export const regionOf = (reframe: Reframe, id: RegionId): CropBox =>
  id === "camera" ? splitParts(reframe).top : reframe;

export function editRegion(
  reframe: Reframe,
  id: RegionId,
  change: Partial<CropBox>,
): Reframe {
  const { x, y, zoom } = { ...regionOf(reframe, id), ...change };
  const inside = (value: number, least = 0) =>
    Math.min(1, Math.max(least, Number.isFinite(value) ? value : least));
  const box = { x: inside(x), y: inside(y), zoom: inside(zoom, ZOOM_MIN[id]) };
  return id === "camera" ? { ...reframe, top: box } : { ...reframe, ...box };
}

/** Moves a piece so that its corner goes there, in fractions of the recorded picture. */
export const movePart = (
  reframe: Reframe,
  { id, w, h }: CropRegion,
  left: number,
  top: number,
): Reframe => {
  const { x, y } = regionOf(reframe, id);
  return editRegion(reframe, id, {
    // A piece as wide or as tall as the picture has nowhere to go that way.
    x: w < 0.999 ? left / (1 - w) : x,
    y: h < 0.999 ? top / (1 - h) : y,
  });
};

/** The framing already made for a platform that takes upright video, if there is one. */
export function configuredFraming(
  targets: readonly Pick<Target, "enabled" | "encoding">[],
): Reframe | null {
  const upright = targets.find(
    ({ enabled, encoding: { preset, reframe } }) =>
      enabled && preset && preset.height > preset.width && reframe,
  );
  return (
    (upright ?? targets.find(({ encoding }) => encoding.reframe))?.encoding
      .reframe ?? null
  );
}
