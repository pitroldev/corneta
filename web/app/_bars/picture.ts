import { CREAM, BRASS, INK } from "./bars";
import { clips, type FilmId } from "./clips";
import { loudFamily } from "./letters";
import { clamp, settle } from "./math";
import type { Box, Ink } from "./scene";

// What demos draw their pictures with.

/** Fractions of a picture. */
type Point = readonly [x: number, y: number];

const MIDDLE: Point = [0.5, 0.5];

/** The frame a film is showing now. */
export const shot = (id: FilmId) => clips()?.film(id).get()?.source ?? null;

/** Fills the box with a picture, `zoom` times larger than it takes, with `at` as centred as it fits. */
export function cover(
  ink: Ink,
  picture: HTMLCanvasElement | null,
  { x, y, w, h }: Box,
  [fx, fy]: Point = MIDDLE,
  zoom = 1,
) {
  if (!picture) return;
  const { width, height } = picture;
  const scale = Math.max(w / width, h / height) * zoom;
  const [sw, sh] = [w / scale, h / scale];
  const sx = clamp(fx * width - sw / 2, 0, width - sw);
  const sy = clamp(fy * height - sh / 2, 0, height - sh);
  ink.drawImage(picture, sx, sy, sw, sh, x, y, w, h);
}

/** The streamer's webcam, close enough to see the face in a small box. */
export const drawCamera = (ink: Ink, box: Box) =>
  cover(ink, shot("caio"), box, [0.555, 0.44], 1.18);

const photos = new Map<string, ImageBitmap | null>();

/** A phone never shows a whole picture larger than this, and decoded pictures stay in memory. */
const POCKET: ImageBitmapOptions = {
  resizeWidth: 640,
  resizeQuality: "high",
};

async function load(src: string) {
  const answer = await fetch(src);
  if (!answer.ok) return;
  // Decoded here, out of the way. An <img> would be decoded in the frame that draws it first.
  const picture = await createImageBitmap(
    await answer.blob(),
    innerWidth < 760 ? POCKET : {},
  );
  photos.set(src, picture);
}

/** An image to draw, or nothing while it loads. Asking for it the first time starts the download. */
export function photo(src: string) {
  if (!photos.has(src)) {
    photos.set(src, null);
    load(src).catch(() => {});
  }
  return photos.get(src) ?? null;
}

/** The skull of the app's own counter, from Lucide (ISC), in a box of 24. */
const SKULL = [
  "m12.5 17-.5-1-.5 1h1z",
  "M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z",
  "M16 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  "M10 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
].join("");

/** How long the number takes to settle after it changes, in milliseconds. */
export const JUMP = 320;

/** The counter as the app draws it on the stream, with the number `age` milliseconds after a change. */
export function drawCounter(
  ink: Ink,
  { x, y, h }: { x: number; y: number; h: number },
  label: string,
  count: number,
  age = JUMP,
) {
  const family = loudFamily();
  const small = `800 ${h * 0.27}px ${family}`;
  const large = `800 ${h * 0.6}px ${family}`;
  const [name, number] = [label.toUpperCase(), String(count)];
  const pad = h * 0.27;
  const icon = h * 0.44;
  ink.font = small;
  const wide = ink.measureText(name).width;
  ink.font = large;
  const digits = ink.measureText(number).width;
  const start = x + pad + icon + pad * 0.6;
  const w = start - x + wide + pad * 0.7 + digits + pad;

  ink.save();
  ink.beginPath();
  ink.roundRect(x, y, w, h, h * 0.1);
  ink.fillStyle = INK;
  ink.fill();
  ink.lineWidth = h * 0.03;
  ink.strokeStyle = BRASS;
  ink.stroke();

  ink.save();
  ink.translate(x + pad, y + (h - icon) / 2);
  ink.scale(icon / 24, icon / 24);
  ink.lineWidth = 2;
  ink.lineCap = ink.lineJoin = "round";
  ink.stroke(new Path2D(SKULL));
  ink.restore();

  ink.textAlign = "left";
  ink.textBaseline = "middle";
  ink.fillStyle = CREAM;
  ink.font = small;
  // Baloo's capitals and figures sit above the middle of its line.
  ink.fillText(name, start, y + h * 0.53);
  ink.fillStyle = BRASS;
  ink.font = large;
  const grow = 1 + 0.45 * (1 - settle(clamp(age / JUMP)));
  ink.translate(x + w - pad - digits / 2, y + h * 0.55);
  ink.scale(grow, grow);
  ink.textAlign = "center";
  ink.fillText(number, 0, 0);
  ink.restore();
}
