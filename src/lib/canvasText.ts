/** Writing on a canvas: the pause screen and the pictures to post. */
import type { Letters } from "./types";

export const DISPLAY = '"Baloo 2", "Segoe UI", system-ui, sans-serif';
const SANS = '"Inter Variable", "Inter", "Segoe UI", system-ui, sans-serif';

/** The pixel ones come with the fonts of the overlays, which only load when asked for. */
export const LETTER_STACK: Record<Letters, string> = {
  full: DISPLAY,
  plain: SANS,
  pixel: `"Corneta Jersey 10", ${DISPLAY}`,
};

/** The pixel ones have a single weight, and a canvas would thicken them to get any other. */
export const fontOf = (letters: Letters, weight: number, size: number) =>
  `${letters === "pixel" ? 400 : weight} ${size}px ${LETTER_STACK[letters]}`;

/**
 * A canvas keeps the letters it had when it was drawn, unlike a page, so they have to load before,
 * even when nothing on the page uses them yet.
 */
export async function loadLetters(letters: Letters): Promise<void> {
  try {
    if (letters === "pixel") await import("../overlay/fonts.css");
    await Promise.all(
      [700, 800].map((weight) =>
        document.fonts?.load(fontOf(letters, weight, 48)),
      ),
    );
    await document.fonts?.ready;
  } catch {
    /* The next letters of the list draw it. */
  }
}

/** Shrink text to maxWidth and leave the selected font in ctx.font. */
export function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  base: number,
  weight: number,
  letters: Letters = "full",
  min = 14,
): number {
  let size = base;
  ctx.font = fontOf(letters, weight, size);
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = fontOf(letters, weight, size);
  }
  return size;
}

export function trimToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  // By code point, so an emoji is never cut in half.
  const kept = [...text];
  while (
    kept.length > 1 &&
    ctx.measureText(`${kept.join("")}…`).width > maxWidth
  )
    kept.pop();
  return `${kept.join("").trimEnd()}…`;
}

/**
 * Breaks words into lines no wider than asked, unless a single word already is. What separates the
 * parts of a title ends a line instead of starting the next one.
 */
export function wrapWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  const spaced = text.trim().replace(/\s+/g, " ");
  for (const word of spaced.split(/ (?![|·•–—-]+(?: |$))/)) {
    const last = lines.length - 1;
    const longer = last < 0 ? word : `${lines[last]} ${word}`;
    if (last >= 0 && ctx.measureText(longer).width > maxWidth) lines.push(word);
    else lines[Math.max(last, 0)] = longer;
  }
  return lines;
}

/** How close large lines of each kind of letters can sit without touching. */
const CLOSEST: Record<Letters, number> = { full: 0.92, plain: 1, pixel: 0.96 };
/** From one line to the next; small letters need more air to be read. */
export const leading = (letters: Letters, size: number): number =>
  size * (size < 100 ? 1.08 : CLOSEST[letters]);

/**
 * The largest letters in which a whole text fits a box, with lines of about the same width. A text
 * too long even for the smallest ones ends in an ellipsis. Leaves the chosen font in ctx.font.
 */
export function fillBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  box: { width: number; height: number },
  [largest, smallest]: readonly [number, number],
  letters: Letters,
): { size: number; lines: string[] } {
  const linesIn = (size: number, width = box.width) => {
    ctx.font = fontOf(letters, 800, size);
    return wrapWords(ctx, text, width);
  };
  const narrowerThan = (lines: string[], width: number) =>
    lines.every((line) => ctx.measureText(line).width <= width);
  const most = (size: number) =>
    Math.max(1, Math.floor(box.height / leading(letters, size)));

  let size = largest;
  let lines = linesIn(size);
  while (
    size > smallest &&
    !(lines.length <= most(size) && narrowerThan(lines, box.width))
  ) {
    size -= 2;
    lines = linesIn(size);
  }
  if (lines.length > most(size)) {
    const kept = most(size) - 1;
    lines = [...lines.slice(0, kept), lines.slice(kept).join(" ")];
  }
  if (!narrowerThan(lines, box.width))
    return {
      size,
      lines: lines.map((line) => trimToWidth(ctx, line, box.width)),
    };
  for (let width = box.width * 0.96; width > box.width / 3; width *= 0.96) {
    const even = linesIn(size, width);
    if (even.length > lines.length || !narrowerThan(even, width)) break;
    lines = even;
  }
  return { size, lines };
}
