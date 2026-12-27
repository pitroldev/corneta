import type { Locale, MessageKey } from "./i18n";

// A few of the overlay styles in src/overlay/presets.ts, drawn by the app's own overlay code.
export const LOOKS = [
  "corneta",
  "comic",
  "kitty",
  "horror",
  "window",
  "june",
  "pocket",
  "note",
] as const;

export type Look = (typeof LOOKS)[number];

/** Each style is one transparent sheet with its pieces in the same cells, as parts of the sheet. */
export type LookPiece = "chat" | "alert" | "counter";

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Height over width, once drawn. */
  shape: number;
}

const SHEET = { width: 1070, height: 1300 };

const cell = (x: number, y: number, w: number, h: number): Cell => ({
  x: x / SHEET.width,
  y: y / SHEET.height,
  w: w / SHEET.width,
  h: h / SHEET.height,
  shape: h / w,
});

export const LOOK_CELLS: Record<LookPiece, Cell> = {
  chat: cell(0, 0, 910, 600),
  alert: cell(0, 615, 1070, 380),
  counter: cell(0, 1010, 690, 290),
};

export const lookSheet = (locale: Locale, look: Look) =>
  `/images/lp/${locale}/look-${look}.webp`;

export const lookName = (look: Look): MessageKey => `look.name.${look}`;
