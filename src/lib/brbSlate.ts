import { alpha, contrast, readable } from "../overlay/color";
import { fit, fontOf, loadLetters, trimToWidth } from "./canvasText";
import { CORNETA_FACE, type DrawnLook } from "./channelLook";
import { readableOn } from "./contrast";
import type { Locale } from "./i18n/locale";
import type { MessageKey } from "./i18n/pt";
import type { Letters } from "./types";

type Translate = (key: MessageKey) => string;

export const NIGHT = "#14100a";

/** The pause screen Corneta draws, as base64 PNGs. */
export interface BrbSlate {
  wide: string;
  /** For the platforms that show the live upright, where the wide one would lose its sides. */
  tall: string;
}

interface Shape {
  width: number;
  height: number;
  /** Middle of the title. The upright one leaves room for what the platforms draw below. */
  middle: number;
  scale: number;
  block: number;
  titleMaxPx: number;
}

export const SLATE = {
  wide: {
    width: 1280,
    height: 720,
    middle: 360,
    scale: 1,
    block: 924,
    titleMaxPx: 132,
  },
  tall: {
    width: 1080,
    height: 1920,
    middle: 830,
    scale: 1.5,
    block: 936,
    titleMaxPx: 280,
  },
} as const satisfies Record<keyof BrbSlate, Shape>;

/**
 * Everything the saved picture depends on, so a change in any of it replaces the picture. The name
 * stays in the middle: the native side trims what it reads back.
 */
export const brbSlateGeneration = (locale: Locale, look: DrawnLook | null) =>
  look
    ? `corneta-slate-v4-${locale}-${look.name}-${look.color}-${look.letters}`
    : `corneta-slate-v3-${locale}`;

/** Breaks a text once, where its two lines are closest in width. */
export function inTwoLines(
  text: string,
  widthOf: (text: string) => number,
): string[] {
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

function fitFont(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  maxPx: number,
  maxWidth: number,
  letters: Letters,
): number {
  let px = maxPx;
  for (; px > 40; px -= 2) {
    ctx.font = fontOf(letters, 800, px);
    if (lines.every((line) => ctx.measureText(line).width <= maxWidth)) break;
  }
  return px;
}

/** Where the ink of some lines starts and ends, measured from the middle of them all. */
function inkOf(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  baselines: number[],
): [top: number, bottom: number] {
  const sizes = lines.map((line) => ctx.measureText(line));
  return [
    Math.min(
      ...sizes.map((ink, i) => baselines[i] - ink.actualBoundingBoxAscent),
    ),
    Math.max(
      ...sizes.map((ink, i) => baselines[i] + ink.actualBoundingBoxDescent),
    ),
  ];
}

const withoutAccents = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "");

/** Without a look it is the pause screen Corneta always had, stroke by stroke. */
export function drawBrbSlate(
  ctx: CanvasRenderingContext2D,
  t: Translate,
  shape: Shape,
  look: DrawnLook | null,
): void {
  const { width, height, middle, scale, block } = shape;
  const upright = height > width;
  const { color, letters } = look ?? CORNETA_FACE;

  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = alpha(color, 5);
  const step = 22 * scale;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 1.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const title = t("brb.slate.title");
  ctx.font = fontOf(letters, 800, 100);
  const lines = upright
    ? inTwoLines(title, (text) => ctx.measureText(text).width)
    : [title];
  const px = fitFont(ctx, lines, shape.titleMaxPx, block - 96 * scale, letters);
  const baselines = lines.map(
    (_, i) => (i - (lines.length - 1) / 2) * px * 0.86,
  );
  let blockHeight = 168;
  let titleShift = 6;
  const [inkTop, inkBottom] = inkOf(ctx, lines, baselines);
  if (look) {
    // Each kind of letters sits at its own height. Centred without the accent, which gets its room.
    const [top, bottom] = inkOf(ctx, lines.map(withoutAccents), baselines);
    const room = Math.max(upright ? 64 : 43, top - inkTop + 18 * scale);
    blockHeight = bottom - top + 2 * room;
    titleShift = 2 * scale - (top + bottom) / 2;
  } else if (upright) {
    // Capitals sit high in the line of the font, and an accent climbs out of it.
    blockHeight = inkBottom - inkTop + 2 * 64;
    titleShift = 2 * scale - (inkTop + inkBottom) / 2;
  }

  const above = middle - blockHeight / 2;
  if (!look) {
    ctx.fillStyle = color;
    ctx.font = fontOf(letters, 700, 34 * scale);
    ctx.fillText("CORNETA · MULTI-STREAM", width / 2, above - 44 * scale);
  } else if (look.name) {
    ctx.fillStyle = readable(color, NIGHT, 4.5);
    fit(ctx, look.name, block, 60 * scale, 800, letters, 30);
    ctx.fillText(
      trimToWidth(ctx, look.name, block),
      width / 2,
      above - 58 * scale,
    );
  }

  ctx.save();
  ctx.translate(width / 2, middle + 6 * scale);
  ctx.rotate(-0.03);
  const left = -block / 2;
  const top = -blockHeight / 2 + 2 * scale;
  ctx.fillStyle = "#0b0805";
  ctx.fillRect(left, top + 10 * scale, block, blockHeight);
  ctx.fillStyle = color;
  ctx.fillRect(left - 8 * scale, top, block, blockHeight);
  if (look && contrast(color, NIGHT) < 1.6) {
    // A colour this dark would leave the title floating on the background.
    ctx.strokeStyle = readable(color, NIGHT, 3);
    ctx.lineWidth = 4 * scale;
    ctx.strokeRect(left - 8 * scale, top, block, blockHeight);
  }
  ctx.fillStyle = look ? readableOn(color) : "#2a1c00";
  ctx.font = fontOf(letters, 800, px);
  lines.forEach((line, i) => ctx.fillText(line, 0, baselines[i] + titleShift));
  ctx.restore();

  ctx.fillStyle = "#c6b69b";
  ctx.font = look
    ? fontOf(letters, 700, 32 * scale)
    : `600 ${30 * scale}px "Inter", "Segoe UI", system-ui, sans-serif`;
  const subtitle = t("brb.slate.subtitle");
  // Its second half is about Corneta, and this screen is the channel's.
  const parts = look
    ? subtitle.split(" — ").slice(0, 1)
    : upright
      ? subtitle.split(" — ")
      : [subtitle];
  parts.forEach((line, i) =>
    ctx.fillText(
      line,
      width / 2,
      middle + blockHeight / 2 + (84 + i * 42) * scale,
    ),
  );
}

function toPng(
  t: Translate,
  shape: Shape,
  look: DrawnLook | null,
): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = shape.width;
  canvas.height = shape.height;
  // Some graphics drivers never hand back what the GPU drew.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  drawBrbSlate(ctx, t, shape, look);
  return canvas.toDataURL("image/png").split(",")[1] ?? null;
}

export async function renderBrbSlate(
  t: Translate,
  look: DrawnLook | null,
): Promise<BrbSlate | null> {
  if (typeof document === "undefined") return null;
  await loadLetters(look?.letters ?? CORNETA_FACE.letters);
  const [wide, tall] = [toPng(t, SLATE.wide, look), toPng(t, SLATE.tall, look)];
  return wide && tall ? { wide, tall } : null;
}
