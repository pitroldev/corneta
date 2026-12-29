// How an enlarged picture fits a screen, and which part of it is worth showing first.

/** Pictures are exported at twice the size they are read at. */
export const EXPORT_SCALE = 2;
export const ZOOM_LEVELS = [1, 1.25, 1.5, 2] as const;
export const FIT = 0;
/** Share of the reading size from which the letters of a picture can still be read. */
const READABLE = 0.8;

export interface Size {
  width: number;
  height: number;
}

/** A point of the picture, as a fraction of its width and height. */
export interface Point {
  x: number;
  y: number;
}

export interface PictureMark {
  /** Left, top, width and height, in percent of the picture. */
  box: readonly [number, number, number, number];
  at?: "left" | "right" | "top" | "bottom" | "end";
}

function fitScaleIn(viewport: Size, picture: Size): number {
  if (viewport.width <= 0 || viewport.height <= 0) return 1;
  const compact = viewport.width <= 460;
  return Math.min(
    1,
    Math.max(1, viewport.width * (compact ? 0.94 : 0.82)) / picture.width,
    Math.max(1, viewport.height * (compact ? 0.68 : 0.72)) / picture.height,
  );
}

export function sizeAt(level: number, viewport: Size, picture: Size): Size {
  const scale = fitScaleIn(viewport, picture) * ZOOM_LEVELS[level];
  return { width: picture.width * scale, height: picture.height * scale };
}

/** A phone fits a whole window of the app only by making its letters too small to read. */
export function openingZoom(viewport: Size, picture: Size): number {
  const wanted = (picture.width / EXPORT_SCALE) * READABLE;
  const index = ZOOM_LEVELS.findIndex(
    (_, level) => sizeAt(level, viewport, picture).width >= wanted,
  );
  return index === -1 ? ZOOM_LEVELS.length - 1 : index;
}

/** Where to look to see a mark: its middle or, when it does not fit on the screen, its start. */
export function focusOn(
  { box: [left, top, width, height] }: PictureMark,
  shown: Size,
  viewport: Size,
): Point {
  const along = (start: number, size: number, room: number) =>
    start / 100 + Math.min(size / 100, room) / 2;
  return {
    x: along(left, width, (viewport.width * 0.9) / shown.width),
    y: along(top, height, (viewport.height * 0.6) / shown.height),
  };
}

export const covers = (
  { box: [left, top, width, height] }: PictureMark,
  { x, y }: Point,
) =>
  x * 100 >= left &&
  x * 100 <= left + width &&
  y * 100 >= top &&
  y * 100 <= top + height;
