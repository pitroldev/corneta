/** What the pictures to post have in common. */
import { readableOn } from "./contrast";

export const POSTER_SIZE = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
} as const;
export type PosterShape = keyof typeof POSTER_SIZE;
export const POSTER_SHAPES = Object.keys(POSTER_SIZE) as PosterShape[];

const DARK = "#1a0f04";
const LIGHT = "#fffaf0";
/** What reads on a colour, and what reads on a block filled with it. */
export const inksOn = (color: string): [ink: string, other: string] =>
  readableOn(color) === "#ffffff" ? [LIGHT, DARK] : [DARK, LIGHT];

export function posterToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to generate PNG"))),
      "image/png",
    ),
  );
}

/** Call this while handling the click: WebKit refuses a copy requested later, even for the image. */
export function copyPoster(canvas: HTMLCanvasElement): Promise<void> {
  return navigator.clipboard.write([
    new ClipboardItem({ "image/png": posterToBlob(canvas) }),
  ]);
}
