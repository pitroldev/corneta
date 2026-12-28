/** Colour pairs to start from and styles drawn by lot that still match. */
import { fromHsl, mix, toHsl } from "./color";
import { change, reset, type Colors, type LookPatch } from "./edit";
import { fontById, FONTS } from "./fonts";
import type { Surface } from "./look";
import {
  LOOK_KEYS,
  OPTIONS,
  type FullLook,
  type Look,
  type LookKey,
  type Spec,
} from "./options";
import { PRESETS, type Preset } from "./presets";
import type { OverlayStyle } from "./saved";
import { wornLook, type OverlaySettings } from "./settings";
import { isUseful } from "./useful";

export const PALETTES: readonly Colors[] = [
  ["#ffb323", "#ff5a36"],
  ["#ff4fa3", "#7c5cff"],
  ["#7c5cff", "#2fd6c3"],
  ["#2fd6c3", "#ffd23f"],
  ["#ff5a36", "#ffd23f"],
  ["#3dfc87", "#1fae5c"],
  ["#5eb0ef", "#ff7ac6"],
  ["#ff3df0", "#2bd9ff"],
  ["#e5383b", "#f5e6c8"],
  ["#b7f34d", "#8b5cf6"],
  ["#c9a45c", "#7a1f2b"],
  ["#9ad0ff", "#ffffff"],
  ["#ff9ecb", "#ffe9a8"],
  ["#00c2a8", "#0b5cff"],
  ["#f97316", "#1fb6ff"],
  ["#d4d4d8", "#71717a"],
  ["#ff6b6b", "#4ecdc4"],
  ["#f72585", "#4cc9f0"],
  ["#ffbe0b", "#3a86ff"],
  ["#06d6a0", "#118ab2"],
  ["#ef476f", "#ffd166"],
  ["#b5179e", "#ffb703"],
  ["#00f5d4", "#f15bb5"],
  ["#9b5de5", "#fee440"],
  ["#e63946", "#a8dadc"],
  ["#2ec4b6", "#ff9f1c"],
  ["#c1121f", "#fdf0d5"],
  ["#6a994e", "#f2e8cf"],
  ["#bc6c25", "#fefae0"],
  ["#e0aaff", "#5a189a"],
  ["#39ff14", "#ff10f0"],
  ["#ffffff", "#111111"],
];

const HUES = [
  [14, "red"],
  [38, "orange"],
  [66, "yellow"],
  [96, "lime"],
  [160, "green"],
  [190, "teal"],
  [214, "sky"],
  [250, "blue"],
  [288, "purple"],
  [345, "pink"],
  [361, "red"],
] as const;
export type ColorName =
  (typeof HUES)[number][1] | "white" | "gray" | "black" | "brown" | "cream";

/** What people would call a colour, for those who hear it instead of seeing it. */
export function colorName(hex: string): ColorName {
  const [h, s, l] = toHsl(hex);
  if (l > 0.93) return "white";
  if (l < 0.09) return "black";
  if (s < 0.12) return "gray";
  if (h >= 14 && h < 50 && l < 0.36) return "brown";
  if (h >= 14 && h < 66 && l > 0.84) return "cream";
  return HUES.find(([end]) => h < end)![1];
}

type Random = () => number;
const one = <T>(random: Random, from: readonly T[]): T =>
  from[Math.floor(random() * from.length)]!;

/** How far apart the two colours sit: neighbours, a triad, opposites. */
const TURNS = [35, -35, 60, 120, 150, 180, 210] as const;

function colors(random: Random): Colors {
  const hue = random() * 360;
  return [
    fromHsl(hue, 0.78 + random() * 0.2, 0.56 + random() * 0.1),
    fromHsl(hue + one(random, TURNS), 0.7 + random() * 0.25, 0.6),
  ];
}

/** Styles with nothing to vary, or that would be something else in other colours. */
const LEFT_OUT: readonly string[] = [
  "corneta",
  "platforms",
  "minimal",
  "gold",
  "pocket",
  "receipt",
];

const ENTRANCES: readonly FullLook["enter"][] = [
  "rise",
  "drop",
  "left",
  "side",
  "zoom",
  "slam",
  "pop",
  "bounce",
  "jelly",
  "stretch",
  "unfold",
  "curtain",
  "iris",
  "wipe",
  "flip",
  "door",
  "swing",
  "hang",
  "roll",
  "dash",
  "boomerang",
  "float",
  "blur",
];
const PARTIES: readonly FullLook["party"][] = [
  "confetti",
  "ribbons",
  "sparks",
  "fireworks",
  "shock",
  "stars",
  "bolts",
  "coins",
  "hearts",
  "balloons",
  "bubbles",
  "notes",
  "emoji",
  "rain",
  "petals",
];
const MOTIONS: readonly FullLook["iconMotion"][] = [
  "bounce",
  "jump",
  "float",
  "pulse",
  "heart",
  "jelly",
  "shake",
  "ring",
  "wobble",
  "swing",
  "dance",
  "flip",
];
/** One of these goes on top of a style that has nothing of the kind. */
const TOUCHES: readonly Look[] = [
  { decor: "sparkles" },
  { decor: "crown" },
  { decor: "phones" },
  { decor: "bow" },
  { fillMotion: "shine" },
  { fillMotion: "sparkle" },
  { fillMotion: "flow" },
  { texture: "dots", textureMove: "diagonal" },
  { texture: "stars", textureMove: "left" },
  { nameMotion: "wave" },
  { nameMotion: "shine" },
  { namePaint: "fade" },
  { textIn: "words" },
  { textIn: "pop" },
  { idle: "float" },
  { idle: "sway" },
  { gloss: "candy" },
  { borderMotion: "run" },
];

/** Everything with a colour besides the text, the names and what is behind them. */
const TRIM = LOOK_KEYS.filter(
  (key): key is "borderColor" =>
    OPTIONS[key].kind === "paint" && !["fill", "ink", "name"].includes(key),
);

/** Colours a style brings of its own take the hue of the new ones, as dark or as light as they were. */
function repaint(look: Look, accent: string): Look {
  const { ink, ...rest } = look;
  const painted: Look = ink?.startsWith("#") ? rest : { ...look };
  const own = (color: string | undefined): color is `#${string}` =>
    !!color?.startsWith("#");
  if (own(painted.fill))
    painted.fill = (
      toHsl(painted.fill)[2] < 0.5
        ? mix(accent, "#07060a", 0.12)
        : mix(accent, "#fffdf8", 0.1)
    ) as `#${string}`;
  if (own(painted.name) && toHsl(painted.name)[1] > 0.3)
    painted.name = "accent";
  for (const key of TRIM) {
    const color = painted[key];
    if (!own(color)) continue;
    const [, s, l] = toHsl(color);
    painted[key] = fromHsl(toHsl(accent)[0], s, l) as `#${string}`;
  }
  return painted;
}

export function surprise(
  random: Random = Math.random,
): OverlayStyle & { from: string } {
  const base: Preset = one(
    random,
    PRESETS.filter(
      ({ id, theme }) => theme !== "season" && !LEFT_OUT.includes(id),
    ),
  );
  const [accent, accent2] = colors(random);
  const group = fontById(base.look.font ?? "")?.group;
  const cousins = FONTS.filter((other) => other.group === group);
  const look: Look = {
    ...repaint(base.look, accent),
    accent,
    accent2,
    ...(cousins.length && random() < 0.6 && { font: one(random, cousins).id }),
    ...(random() < 0.6 && { enter: one(random, ENTRANCES) }),
  };
  const touch = one(random, TOUCHES);
  if (
    random() < 0.6 &&
    Object.keys(touch).every((key) => !(key in look)) &&
    look.shape !== "none"
  )
    Object.assign(look, touch);
  return {
    from: base.id,
    look,
    surfaces: {
      alerts: {
        apart: false,
        look: {
          ...repaint(base.alerts ?? {}, accent),
          party: one(random, PARTIES),
          iconMotion: one(random, MOTIONS),
        },
      },
      ...(base.highlight && {
        highlight: { apart: false, look: repaint(base.highlight, accent) },
      }),
      ...(base.counter && {
        counter: { apart: false, look: repaint(base.counter, accent) },
      }),
    },
  };
}

/** They decide what is said and how much of it, which is nothing to leave to luck. */
const DECIDED: readonly LookKey[] = [
  "ink",
  "lines",
  "nameBoost",
  "nameMax",
  "gifs",
  "replies",
  "marks",
  "links",
  "alertPlatform",
  "counterIcon",
  "digits",
];
/** What the streamer wrote or brought stays too. */
const isDrawable = (key: LookKey) =>
  !DECIDED.includes(key) &&
  OPTIONS[key].kind !== "text" &&
  OPTIONS[key].kind !== "media";

/** How often a draw turns each one off, when it is not the usual. Names always stay. */
const OFF: Partial<Record<LookKey, number>> = {
  namePlace: 0,
  shape: 0.05,
  enter: 0.05,
  leave: 0.05,
  party: 0.05,
};
const USUALLY_OFF = 0.4;

function draw(key: LookKey, random: Random): unknown {
  const spec: Spec = OPTIONS[key];
  switch (spec.kind) {
    case "color":
      return colors(random)[0];
    case "paint":
      return one(random, spec.values);
    case "choice":
      return spec.values.includes("none") &&
        random() < (OFF[key] ?? USUALLY_OFF)
        ? "none"
        : one(
            random,
            spec.values.filter((value) => value !== "none"),
          );
    case "range": {
      const { base, min, max, step } = spec;
      if (step === 45) return Math.floor(random() * 8) * 45;
      // Any less and the game shows through the words.
      if (key === "opacity") return 60 + Math.floor(random() * 41);
      const low = base - (base - min) * 0.35;
      const at = low + random() * (base + (max - base) * 0.3 - low);
      return Number((min + Math.round((at - min) / step) * step).toFixed(2));
    }
    case "flag":
      return random() < 0.35;
    case "font":
      return random() < 0.25 ? "" : one(random, FONTS).id;
  }
}

/** Draws a part of the look by lot, from the ground up, and leaves the rest as it is. */
export function redraw(
  s: OverlaySettings,
  surface: Surface,
  keys: readonly LookKey[],
  random: Random = Math.random,
): LookPatch {
  const drawable = keys.filter(isDrawable);
  const base = { ...s, ...reset(s, surface, drawable) };
  const worn = (look: Look) => wornLook(base, surface, look);
  let drawn: Look = {};
  for (const key of drawable)
    // What comes first in a part decides whether the rest of it does anything.
    if (isUseful(key, worn(drawn), surface))
      drawn = { ...drawn, [key]: draw(key, random) };
  if (drawn.accent && drawn.accent2)
    [drawn.accent, drawn.accent2] = colors(random);
  const last = worn(drawn);
  for (const key of drawable)
    if (!isUseful(key, last, surface)) delete drawn[key];
  return change(base, surface, drawn);
}

/** The strongest colours of a picture, such as the channel's logo. */
export function strongColors(
  { data }: Pick<ImageData, "data">,
  count = 5,
): string[] {
  const bins = new Map<
    number,
    { r: number; g: number; b: number; n: number }
  >();
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3]! < 200) continue;
    const [r, g, b] = [data[at]!, data[at + 1]!, data[at + 2]!];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bin.n++;
    bins.set(key, bin);
  }
  const found = [...bins.values()]
    // The soft edge between two colours is made of shades that are neither.
    .filter(({ n }) => n * 400 > data.length)
    .map(({ r, g, b, n }) => {
      const hex = `#${[r, g, b]
        .map((sum) =>
          Math.round(sum / n)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
      const [h, s, l] = toHsl(hex);
      // Black outlines and white backgrounds cover most of a logo without being its colour.
      const lively = s * (1 - Math.abs(2 * l - 1));
      return { hex, h, l, weight: n * (0.02 + lively) };
    })
    .sort((a, b) => b.weight - a.weight);
  const kept: typeof found = [];
  for (const color of found) {
    const near = kept.some(({ h, l }) => {
      const turn = Math.abs(h - color.h);
      return Math.min(turn, 360 - turn) < 24 && Math.abs(l - color.l) < 0.22;
    });
    if (!near) kept.push(color);
    if (kept.length === count) break;
  }
  return kept.map(({ hex }) => hex);
}
