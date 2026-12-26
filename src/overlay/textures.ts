/** Patterns laid over a background, each one a tile that repeats and can therefore slide. */
import { alpha } from "./color";
import type { FullLook } from "./options";
import { STAMPS, type Stamp } from "./stamps";

export const dataUrl = (svg: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Stretches to whatever it fills: a tile rounded to fit would have gaps otherwise. */
export const svgOf = (width: number, height: number, inner: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${inner}</svg>`;

type Name = Exclude<FullLook["texture"], "none">;
type Size = readonly [width: number, height: number];

/** Drawn by CSS itself; `s` turns a length of the tile into the size that was asked for. */
interface Weave {
  tile: Size;
  weave(color: string, s: (em: number) => string): string[];
}
/** Drawn as a picture of `view` units that fills the tile. */
interface Print {
  tile: Size;
  view: Size;
  print: string;
}

const shift = (x: number, y: number, turn: number, inner: string, scale = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${turn} 12 12) scale(${scale})">${inner}</g>`;
const stamp = (name: Stamp) =>
  `<path fill-rule="evenodd" d="${STAMPS[name]}"/>`;
/** Two of the same drawing, turned a little to each side. */
const pair = (name: Stamp, turn = 13): Print => ({
  tile: [1.7, 1.7],
  view: [48, 48],
  print: shift(0, 0, -turn, stamp(name)) + shift(24, 24, turn, stamp(name)),
});
const strokes = (d: string, width: number, more = "") =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}"${more}/>`;
const rounded = ' stroke-linecap="round" stroke-linejoin="round"';

const hair = (s: (em: number) => string, em: number) => `max(1px, ${s(em)})`;

const PATTERNS: Record<Name, Weave | Print> = {
  dots: {
    tile: [0.42, 0.42],
    weave: (c) => [`radial-gradient(circle, ${c} 26%, transparent 29%)`],
  },
  halftone: {
    tile: [0.72, 0.72],
    view: [24, 24],
    print:
      '<circle cx="6" cy="6" r="4.6"/><circle cx="18" cy="18" r="4.6"/><circle cx="18" cy="6" r="2.300"/><circle cx="6" cy="18" r="2.300"/>',
  },
  stripes: {
    tile: [1.13, 1.13],
    weave: (c) => [
      `linear-gradient(45deg, ${c} 17.5%, transparent 0 50%, ${c} 0 67.5%, transparent 0)`,
    ],
  },
  lines: {
    tile: [1, 0.2],
    weave: (c, s) => [
      `linear-gradient(0deg, ${c} ${hair(s, 0.06)}, transparent 0)`,
    ],
  },
  grid: {
    tile: [0.8, 0.8],
    weave: (c, s) => [
      `linear-gradient(${c} ${hair(s, 0.05)}, transparent 0)`,
      `linear-gradient(90deg, ${c} ${hair(s, 0.05)}, transparent 0)`,
    ],
  },
  checks: {
    tile: [0.8, 0.8],
    weave: (c) => [
      `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0)`,
    ],
  },
  plaid: {
    tile: [1.7, 1.7],
    view: [48, 48],
    print:
      '<g opacity=".55"><path d="M4 0h16v48H4z"/><path d="M0 4h48v16H0z"/></g><path d="M31 0h2.500v48H31zM37 0h2.500v48H37zM0 31h48v2.500H0zM0 37h48v2.500H0z"/>',
  },
  zigzag: {
    tile: [0.9, 0.9],
    view: [24, 24],
    print: strokes("M-2 8 6 2l12 9 8-6M-2 20l8-6 12 9 8-6", 4),
  },
  waves: {
    tile: [1.4, 0.7],
    view: [48, 24],
    print: strokes("M-6 12Q0 3 6 12T18 12 30 12 42 12 54 12", 4),
  },
  pavement: {
    tile: [2.2, 1.35],
    view: [64, 40],
    print:
      '<path d="M0 10C9-3 23-3 32 10S55 23 64 10V30C55 43 41 43 32 30S9 17 0 30z"/>',
  },
  scales: {
    tile: [1, 1],
    view: [32, 32],
    print: strokes(
      "M0 0a16 16 0 0 0 32 0M-16 16a16 16 0 0 0 32 0 16 16 0 0 0 32 0",
      2.6,
    ),
  },
  bricks: {
    tile: [1.6, 1.07],
    view: [48, 32],
    print: strokes("M0 1.300h48M0 17.300h48M12 1v16M36 17v16", 2.6),
  },
  hexes: {
    tile: [0.95, 1.63],
    view: [28, 48],
    print: strokes("M14 48V32L0 24V8L14 0l14 8v16L14 32", 2.4),
  },
  triangles: {
    tile: [0.95, 0.82],
    view: [28, 24],
    print: '<path d="M0 24 14 0l14 24z"/>',
  },
  diamonds: {
    tile: [1.1, 1.7],
    view: [32, 48],
    print:
      '<path opacity=".7" d="M16 0l16 24-16 24L0 24z"/>' +
      strokes("M0 0l32 48M32 0 0 48", 1.5, ' stroke-dasharray="3 3"'),
  },
  tiles: {
    tile: [2, 2],
    view: [48, 48],
    print:
      '<path d="M24 5c3 8 8 13 19 19-11 6-16 11-19 19-3-8-8-13-19-19 11-6 16-11 19-19z"/><path d="M0 0h13A13 13 0 0 1 0 13zM48 0v13A13 13 0 0 1 35 0zM48 48H35a13 13 0 0 1 13-13zM0 48V35a13 13 0 0 1 13 13z"/>' +
      strokes("M.6 .6h46.800v46.800H.6z", 1.2),
  },
  plus: {
    tile: [1.3, 1.3],
    view: [36, 36],
    print:
      '<path d="M7 3h4v4h4v4h-4v4H7v-4H3V7h4zM25 21h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>',
  },
  confetti: {
    tile: [2.4, 2.4],
    view: [64, 64],
    print:
      '<path d="M8 6l8 3-2 5-8-3zM40 4l5 6-4 3-5-6zM56 22l6 1-1 5-6-1zM22 24l7-4 3 5-7 4zM4 38l6 5-3 4-6-5zM40 36l8-2 1 5-8 2zM18 50l8 2-1 5-8-2zM50 52l4-7 5 3-4 7z"/><circle cx="28" cy="9" r="2.600"/><circle cx="10" cy="24" r="2.600"/><circle cx="30" cy="42" r="2.600"/><circle cx="38" cy="57" r="2.600"/><circle cx="47" cy="22" r="2.600"/>',
  },
  stars: pair("stars"),
  hearts: pair("hearts"),
  paws: pair("paws"),
  flowers: pair("flowers"),
  leaves: pair("leaves", 24),
  drops: pair("drops", 0),
  bubbles: {
    tile: [2.4, 2.4],
    view: [64, 64],
    print:
      shift(4, 4, 0, stamp("bubbles")) +
      shift(36, 8, 20, stamp("bubbles"), 0.6) +
      shift(32, 32, -10, stamp("bubbles"), 1.15) +
      shift(6, 40, 0, stamp("bubbles"), 0.65),
  },
  moons: {
    tile: [2.2, 2.2],
    view: [56, 56],
    print:
      shift(2, 2, 0, stamp("moons")) +
      shift(32, 30, -18, stamp("moons"), 0.8) +
      shift(34, 4, 0, stamp("stars"), 0.5) +
      shift(6, 36, 0, stamp("stars"), 0.6),
  },
  bolts: pair("bolts", 8),
  notes: pair("notes", 10),
  skulls: pair("skulls", 9),
  pads: pair("pads", 12),
  circuit: {
    tile: [2.4, 2.4],
    view: [64, 64],
    print:
      strokes(
        "M0 12h14l8 8v14M64 12H46l-6 6M0 44h10l8 8v12M40 44v-8l10-10h14M22 64V54M40 64V44M64 44H52l-6 8v12",
        2.2,
        rounded,
      ) +
      '<circle cx="22" cy="37" r="3.400"/><circle cx="37" cy="21" r="3.400"/><circle cx="29" cy="7" r="2.600"/><circle cx="55" cy="54" r="2.600"/><circle cx="8" cy="28" r="2.600"/>',
  },
  camo: {
    tile: [3.4, 3.4],
    view: [96, 96],
    print: [
      [0, 0],
      [96, 0],
      [0, 96],
      [96, 96],
    ]
      .map(
        ([x, y]) =>
          `<g transform="translate(${x! - 96} ${y! - 96})"><path d="M66 60c14-10 30 2 44-6s26 4 20 16-18 6-26 14-22 14-32 6-18-22-6-30z"/><path opacity=".55" d="M112 96c10-8 22-4 30 4s22 2 26 14-10 20-22 16-14 6-28 2-18-26-6-36z"/><path opacity=".75" d="M70 118c10-6 18 2 20 10s16 8 12 18-22 8-30 2-14-22-2-30z"/></g>`,
      )
      .join(""),
  },
  wood: {
    tile: [4, 1.5],
    view: [128, 48],
    print: strokes(
      "M0 6C24 2 40 10 64 7S104 2 128 6M0 15C20 12 34 21 58 19S96 9 128 15M0 26C18 24 30 31 46 31S66 24 84 24 110 30 128 26M0 36C26 33 40 42 64 40S106 32 128 36M0 45C30 43 52 48 72 46S110 42 128 45M58 27c6-4 16-3 18 1s-12 5-18 2z",
      1.7,
    ),
  },
  noise: {
    tile: [5, 5],
    view: [128, 128],
    print:
      '<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feComponentTransfer result="g"><feFuncA type="discrete" tableValues="0 0 0 .5 1 1"/></feComponentTransfer><feFlood flood-color="currentColor"/><feComposite in2="g" operator="in"/></filter><rect width="128" height="128" filter="url(#n)"/>',
  },
};

export interface Texture {
  /** Ready for `background`, already repeated. */
  layers: string[];
  /** Size of the tile in the box's `em`: sliding by it brings the pattern back to where it was. */
  tile: Size;
}

const NONE: Texture = { layers: [], tile: [1, 1] };

/** A pattern in one translucent colour; `scale` is 1 for the usual size. */
export function texture(
  name: FullLook["texture"],
  hex: string,
  strength: number,
  scale = 1,
): Texture {
  if (name === "none") return NONE;
  const pattern = PATTERNS[name];
  const at = (em: number) => Number((em * scale).toFixed(3));
  const tile = [at(pattern.tile[0]), at(pattern.tile[1])] as const;
  const layers =
    "weave" in pattern
      ? pattern.weave(alpha(hex, strength), (em) => `${at(em)}em`)
      : [
          dataUrl(
            svgOf(
              ...pattern.view,
              `<g fill="currentColor" color="${hex}" opacity="${strength / 100}">${pattern.print}</g>`,
            ),
          ),
        ];
  return {
    layers: layers.map((layer) => `${layer} 0 0 / ${tile[0]}em ${tile[1]}em`),
    tile,
  };
}
