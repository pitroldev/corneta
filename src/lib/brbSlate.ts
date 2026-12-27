import type { Locale } from "./i18n/locale";
import type { MessageKey } from "./i18n/pt";

type Translate = (key: MessageKey) => string;

/** The default pause screen as base64 PNGs. */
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

const WIDE: Shape = {
  width: 1280,
  height: 720,
  middle: 360,
  scale: 1,
  block: 924,
  titleMaxPx: 132,
};
const TALL: Shape = {
  width: 1080,
  height: 1920,
  middle: 830,
  scale: 1.5,
  block: 936,
  titleMaxPx: 280,
};

/** Include locale in the generation signature so changing language replaces the on-air PNG. */
export const brbSlateGeneration = (locale: Locale) =>
  `corneta-slate-v3-${locale}`;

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
): number {
  let px = maxPx;
  for (; px > 40; px -= 2) {
    ctx.font = `800 ${px}px "Baloo 2", "Segoe UI", system-ui, sans-serif`;
    if (lines.every((line) => ctx.measureText(line).width <= maxWidth)) break;
  }
  return px;
}

function draw(t: Translate, shape: Shape): string | null {
  const { width, height, middle, scale, block } = shape;
  const upright = height > width;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  // Some graphics drivers never hand back what the GPU drew.
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = "#14100a";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,179,35,0.05)";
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
  ctx.font = '800 100px "Baloo 2", "Segoe UI", system-ui, sans-serif';
  const lines = upright
    ? inTwoLines(title, (text) => ctx.measureText(text).width)
    : [title];
  const px = fitFont(ctx, lines, shape.titleMaxPx, block - 96 * scale);
  const baselines = lines.map(
    (_, i) => (i - (lines.length - 1) / 2) * px * 0.86,
  );
  let blockHeight = 168;
  let titleShift = 6;
  if (upright) {
    // Capitals sit high in the line of the font, and an accent climbs out of it.
    const inkTop = Math.min(
      ...lines.map(
        (line, i) =>
          baselines[i] - ctx.measureText(line).actualBoundingBoxAscent,
      ),
    );
    const inkBottom = Math.max(
      ...lines.map(
        (line, i) =>
          baselines[i] + ctx.measureText(line).actualBoundingBoxDescent,
      ),
    );
    blockHeight = inkBottom - inkTop + 2 * 64;
    titleShift = 2 * scale - (inkTop + inkBottom) / 2;
  }

  ctx.fillStyle = "#ffb323";
  ctx.font = `700 ${34 * scale}px "Baloo 2", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(
    "CORNETA · MULTI-STREAM",
    width / 2,
    middle - blockHeight / 2 - 44 * scale,
  );

  ctx.save();
  ctx.translate(width / 2, middle + 6 * scale);
  ctx.rotate(-0.03);
  const left = -block / 2;
  const top = -blockHeight / 2 + 2 * scale;
  ctx.fillStyle = "#0b0805";
  ctx.fillRect(left, top + 10 * scale, block, blockHeight);
  ctx.fillStyle = "#ffb323";
  ctx.fillRect(left - 8 * scale, top, block, blockHeight);
  ctx.fillStyle = "#2a1c00";
  ctx.font = `800 ${px}px "Baloo 2", "Segoe UI", system-ui, sans-serif`;
  lines.forEach((line, i) => ctx.fillText(line, 0, baselines[i] + titleShift));
  ctx.restore();

  ctx.fillStyle = "#c6b69b";
  ctx.font = `600 ${30 * scale}px "Inter", "Segoe UI", system-ui, sans-serif`;
  const subtitle = t("brb.slate.subtitle");
  (upright ? subtitle.split(" — ") : [subtitle]).forEach((line, i) =>
    ctx.fillText(
      line,
      width / 2,
      middle + blockHeight / 2 + (84 + i * 42) * scale,
    ),
  );

  return c.toDataURL("image/png").split(",")[1] ?? null;
}

export async function renderBrbSlate(t: Translate): Promise<BrbSlate | null> {
  if (typeof document === "undefined") return null;
  // Wait for the brand font before rasterizing.
  try {
    await document.fonts?.ready;
  } catch {
    /* Use the fallback font if loading fails. */
  }
  const [wide, tall] = [draw(t, WIDE), draw(t, TALL)];
  return wide && tall ? { wide, tall } : null;
}
