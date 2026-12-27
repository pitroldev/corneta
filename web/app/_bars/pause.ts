import { quietFamily, loudFamily } from "./letters";
import type { Ink, Stage } from "./scene";

export interface PauseWords {
  title: string;
  /** A dash in it breaks the line on the upright screen. */
  subtitle: string;
}

/** Breaks a text once, where its two lines are closest in width. */
export function inTwoLines(text: string, widthOf: (text: string) => number) {
  const words = text.split(" ");
  let best = [text];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map(widthOf));
    if (width < bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return best;
}

const TILE = 64;
let dots: CanvasPattern | null = null;

/** The faint dots behind the board: one tile repeated, since drawing them all would miss a frame. */
function dotted(ink: Ink, step: number, radius: number) {
  if (!dots) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = TILE;
    const pen = tile.getContext("2d")!;
    pen.fillStyle = "#ffb323";
    pen.beginPath();
    pen.arc(TILE / 2, TILE / 2, (radius / step) * TILE, 0, 7);
    pen.fill();
    dots = ink.createPattern(tile, "repeat")!;
  }
  dots.setTransform(new DOMMatrix().scale(step / TILE));
  return dots;
}

/** The screen every platform gets while the streamer is away, as `src/lib/brbSlate.ts` draws it. */
export function drawPause(
  ink: Ink,
  { w, h, view }: Stage,
  { title, subtitle }: PauseWords,
) {
  const upright = view.h > view.w * 1.05;
  const scale = upright ? 1.5 : 1;
  const block = upright ? 936 : 924;
  const fit = upright
    ? Math.min(view.w / 1010, view.h / 1180)
    : Math.min(view.w / 990, view.h / 420);
  const [loud, quiet] = [loudFamily(), quietFamily()];

  ink.fillStyle = "#14100a";
  ink.fillRect(0, 0, w, h);
  ink.save();
  ink.globalAlpha = 0.05;
  ink.fillStyle = dotted(ink, 22 * scale * fit, 1.2 * scale * fit);
  ink.fillRect(0, 0, w, h);
  ink.restore();

  ink.save();
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  ink.translate(view.x + view.w / 2, view.y + view.h / 2);
  ink.scale(fit, fit);

  const bold = (px: number) => `800 ${px}px ${loud}`;
  const widthOf = (text: string) => ink.measureText(text).width;
  ink.font = bold(100);
  const lines = upright ? inTwoLines(title, widthOf) : [title];
  const px = Math.min(
    upright ? 280 : 132,
    (100 * (block - 96 * scale)) / Math.max(...lines.map(widthOf)),
  );
  ink.font = bold(px);
  const baselines = lines.map(
    (_, i) => (i - (lines.length - 1) / 2) * px * 0.86,
  );
  let height = 168;
  let shift = 6;
  if (upright) {
    // Capitals sit high in the line of the font, and an accent climbs out of it.
    const boxes = lines.map((line) => ink.measureText(line));
    const top = Math.min(
      ...boxes.map((box, i) => baselines[i] - box.actualBoundingBoxAscent),
    );
    const bottom = Math.max(
      ...boxes.map((box, i) => baselines[i] + box.actualBoundingBoxDescent),
    );
    height = bottom - top + 128;
    shift = 2 * scale - (top + bottom) / 2;
  }
  // The line below is longer than the one above, so the group is centred and not the block.
  ink.translate(0, -19 * scale);

  ink.fillStyle = "#ffb323";
  ink.font = `700 ${34 * scale}px ${loud}`;
  ink.fillText("CORNETA · MULTI-STREAM", 0, -height / 2 - 44 * scale);

  ink.save();
  ink.translate(0, 6 * scale);
  ink.rotate(-0.03);
  const top = -height / 2 + 2 * scale;
  ink.fillStyle = "#0b0805";
  ink.fillRect(-block / 2, top + 10 * scale, block, height);
  ink.fillStyle = "#ffb323";
  ink.fillRect(-block / 2 - 8 * scale, top, block, height);
  ink.fillStyle = "#2a1c00";
  ink.font = bold(px);
  lines.forEach((line, i) => ink.fillText(line, 0, baselines[i] + shift));
  ink.restore();

  ink.fillStyle = "#c6b69b";
  ink.font = `600 ${30 * scale}px ${quiet}`;
  (upright ? subtitle.split(" — ") : [subtitle]).forEach((line, i) =>
    ink.fillText(line, 0, height / 2 + (84 + i * 42) * scale),
  );
  ink.restore();
}
