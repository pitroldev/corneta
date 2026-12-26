/** Colour maths for the overlays. OBS 30 ships Chromium 103, which has no CSS `color-mix()`. */
export type Rgb = [number, number, number];

export const HEX = /^#[0-9a-f]{6}$/i;

export function toRgb(hex: string): Rgb {
  const raw = hex.replace("#", "");
  const full =
    raw.length === 3 ? [...raw].map((digit) => digit + digit).join("") : raw;
  return [0, 2, 4].map(
    (at) => parseInt(full.slice(at, at + 2), 16) || 0,
  ) as Rgb;
}

export const toHex = (rgb: readonly number[]): string =>
  "#" +
  rgb
    .map((part) =>
      Math.round(Math.min(255, Math.max(0, part)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

/** `amount` of `a` over `b`, from 0 to 1. */
export function mix(a: string, b: string, amount: number): string {
  const [from, to] = [toRgb(b), toRgb(a)];
  return toHex(from.map((part, i) => part + (to[i]! - part) * amount));
}

/** Percent alpha keeps equal colours equal as strings. */
export function alpha(hex: string, percent: number): string {
  if (percent >= 100) return hex;
  return `rgba(${toRgb(hex).join(",")},${Math.max(0, percent) / 100})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((part) => {
    const c = part / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

/** Black or white, whichever reads better on `hex`. */
export const inkOn = (hex: string): string =>
  contrast(hex, "#1a120a") > contrast(hex, "#ffffff") ? "#1a120a" : "#ffffff";

/** Moves a colour towards white or black until it reads on `surface`, keeping its hue. */
export function readable(hex: string, surface: string, least = 4): string {
  const towards = inkOn(surface) === "#ffffff" ? "#ffffff" : "#000000";
  let color = hex;
  for (let step = 0; step < 30 && contrast(color, surface) < least; step++)
    color = mix(towards, color, 0.12);
  return color;
}

export function toHsl(hex: string): [h: number, s: number, l: number] {
  const [r, g, b] = toRgb(hex).map((part) => part / 255) as Rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  const l = (max + min) / 2;
  if (!span) return [0, 0, l];
  const s = span / (1 - Math.abs(2 * l - 1));
  const h =
    max === r
      ? ((g - b) / span + 6) % 6
      : max === g
        ? (b - r) / span + 2
        : (r - g) / span + 4;
  return [h * 60, s, l];
}

export function fromHsl(h: number, s: number, l: number): string {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const at = (((h % 360) + 360) % 360) / 60;
  const x = chroma * (1 - Math.abs((at % 2) - 1));
  const [r, g, b] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ][Math.floor(at)]!;
  const base = l - chroma / 2;
  return toHex([r!, g!, b!].map((part) => (part + base) * 255));
}

/** Colours for people without one, spread between the two channel colours and their neighbours. */
export function palette(accent: string, second: string): string[] {
  const [h, s] = toHsl(accent);
  const vivid = Math.max(0.55, s);
  return [
    accent,
    second,
    fromHsl(h + 40, vivid, 0.66),
    fromHsl(h - 40, vivid, 0.66),
    fromHsl(h + 180, vivid, 0.7),
    mix("#ffffff", accent, 0.45),
    mix("#ffffff", second, 0.45),
  ];
}

/** The same name always lands on the same colour. */
export function pick<T>(name: string, from: readonly T[]): T {
  let hash = 0;
  for (const char of name.toLowerCase())
    hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return from[hash % from.length]!;
}
