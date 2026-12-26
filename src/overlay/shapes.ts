import type { FullLook } from "./options";
import { dataUrl, svgOf } from "./textures";

/** Widths in CSS order. */
export type Edges = readonly [
  top: number,
  right: number,
  bottom: number,
  left: number,
];
const even = (x: number, y: number): Edges => [y, x, y, x];

/** Boxes CSS cannot draw, as an SVG path made for the box's real size. */
interface Drawing {
  /** `c` is the corner size; everything is in pixels. */
  path(w: number, h: number, c: number): string;
  /** Only the lines are drawn this way; the background stays a plain rectangle. */
  open?: boolean;
  /** Has a front and a back, so it turns around on the right side of the screen. */
  faces?: boolean;
  /** How many corners the text has to stay away from each edge. */
  room: Edges;
}

type Point = readonly [x: number, y: number];

const at = (n: number) => Number(n.toFixed(2));
const polygon = (points: readonly Point[]) =>
  `M${points.map(([x, y]) => `${at(x)} ${at(y)}`).join("L")}Z`;

/** The four edges, clockwise, as a start, a direction and a length. */
const edges = (w: number, h: number, i = 0) =>
  [
    [i, i, 1, 0, w - 2 * i],
    [w - i, i, 0, 1, h - 2 * i],
    [w - i, h - i, -1, 0, w - 2 * i],
    [i, h - i, 0, -1, h - 2 * i],
  ] as const;

/** Always the same irregularity for the same place, so a redraw does not shake. */
const chance = (seed: number) => {
  const wave = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return wave - Math.floor(wave);
};

/** A closed line that passes softly between the points instead of touching them. */
function soft(points: readonly Point[]): string {
  const half = (i: number): Point => {
    const [a, b] = [points[i]!, points[(i + 1) % points.length]!];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const [x, y] = half(points.length - 1);
  return `M${at(x)} ${at(y)}${points
    .map(([cx, cy], i) => {
      const [ex, ey] = half(i);
      return `Q${at(cx)} ${at(cy)} ${at(ex)} ${at(ey)}`;
    })
    .join("")}Z`;
}

/** Both ends worn out, from the top to the bottom of each one. */
function frayed(
  w: number,
  h: number,
  deep: number,
  row: number,
  slope: number,
): Point[] {
  const rows = Math.max(3, Math.round(h / row));
  const end = (seed: number, x: (rough: number) => number): Point[] =>
    Array.from({ length: rows }, (_, i): Point[] => {
      const rough = chance(seed + i) * deep;
      const bend = (chance(seed + i * 5 + 9) - 0.5) * slope;
      return [
        [x(rough), (i / rows) * h],
        [x(Math.max(0, rough + bend)), ((i + 1) / rows) * h],
      ];
    }).flat();
  return [...end(3, (x) => w - x), ...end(70, (x) => x).reverse()];
}

const DRAWINGS = {
  cut: {
    path: (w, h, c) =>
      polygon([
        [c, 0],
        [w, 0],
        [w, h - c],
        [w - c, h],
        [0, h],
        [0, c],
      ]),
    room: even(0.12, 0),
  },
  notch: {
    path(w, h, c) {
      const bite = (x: number, y: number) =>
        `A${at(c)} ${at(c)} 0 0 0 ${at(x)} ${at(y)}`;
      return `M${at(c)} 0H${at(w - c)}${bite(w, c)}V${at(h - c)}${bite(w - c, h)}H${at(c)}${bite(0, h - c)}V${at(c)}${bite(c, 0)}Z`;
    },
    room: even(0.3, 0.12),
  },
  pixel: {
    path(w, h, c) {
      const s = Math.max(2, Math.round(c / 3));
      const corner: Point[] = [
        [0, 2 * s],
        [s, 2 * s],
        [s, s],
        [2 * s, s],
        [2 * s, 0],
      ];
      const flip = (fx: boolean, fy: boolean): Point[] => {
        const turned = corner.map(([x, y]): Point => [
          fx ? w - x : x,
          fy ? h - y : y,
        ]);
        return fx === fy ? turned : turned.reverse();
      };
      return polygon([
        ...flip(false, false),
        ...flip(true, false),
        ...flip(true, true),
        ...flip(false, true),
      ]);
    },
    room: even(0.2, 0),
  },
  cloud: {
    path(w, h, c) {
      const inset = c * 0.34;
      let path = `M${at(inset)} ${at(inset)}`;
      for (const [x, y, dx, dy, length] of edges(w, h, inset)) {
        const puffs = Math.max(1, Math.round(length / (c * 1.15)));
        const step = length / puffs;
        const wide = at(step * 0.56);
        const deep = at(Math.min(step * 0.56, inset * 1.9));
        for (let i = 1; i <= puffs; i++)
          path += `A${dy ? `${deep} ${wide}` : `${wide} ${deep}`} 0 0 1 ${at(x + dx * step * i)} ${at(y + dy * step * i)}`;
      }
      return `${path}Z`;
    },
    room: even(0.45, 0.32),
  },
  stamp: {
    path(w, h, c) {
      const r = c * 0.2;
      let path = "M0 0";
      for (const [x, y, dx, dy, length] of edges(w, h)) {
        const bites = Math.max(2, Math.round(length / (c * 0.62)));
        const step = length / bites;
        for (let i = 0; i < bites; i++) {
          const middle = step * (i + 0.5);
          const [a, b] = [middle - r, middle + r];
          path += `L${at(x + dx * a)} ${at(y + dy * a)}A${at(r)} ${at(r)} 0 0 0 ${at(x + dx * b)} ${at(y + dy * b)}`;
        }
        path += `L${at(x + dx * length)} ${at(y + dy * length)}`;
      }
      return `${path}Z`;
    },
    room: even(0.2, 0.14),
  },
  torn: {
    path(w, h, c) {
      const deep = c * 0.34;
      const count = Math.max(4, Math.round(w / (c * 0.42)));
      const tear = (seed: number, y: (rough: number) => number): Point[] =>
        Array.from({ length: count + 1 }, (_, i) => {
          const drift = i && i < count ? (chance(seed + i * 3) - 0.5) * 0.8 : 0;
          return [((i + drift) / count) * w, y(chance(seed + i) * deep)];
        });
      return polygon([
        ...tear(1, (rough) => rough),
        ...tear(50, (rough) => h - rough).reverse(),
      ]);
    },
    room: even(0, 0.3),
  },
  ticket: {
    path(w, h, c) {
      const r = Math.min(c * 0.6, h / 3);
      const m = h / 2;
      const q = c * 0.3;
      const round = (x: number, y: number) =>
        `Q${at(x > w / 2 ? w : 0)} ${at(y > m ? h : 0)} ${at(x)} ${at(y)}`;
      const bite = (x: number, y: number) =>
        `A${at(r)} ${at(r)} 0 0 0 ${at(x)} ${at(y)}`;
      return `M${at(q)} 0H${at(w - q)}${round(w, q)}V${at(m - r)}${bite(w, m + r)}V${at(h - q)}${round(w - q, h)}H${at(q)}${round(0, h - q)}V${at(m + r)}${bite(0, m - r)}V${at(q)}${round(q, 0)}Z`;
    },
    room: even(0.45, 0),
  },
  ribbon: {
    path: (w, h, c) =>
      polygon([
        [0, 0],
        [w, 0],
        [w - c, h / 2],
        [w, h],
        [0, h],
        [c, h / 2],
      ]),
    room: even(0.95, 0),
  },
  points: {
    path: (w, h, c) =>
      polygon([
        [c, 0],
        [w - c, 0],
        [w, h / 2],
        [w - c, h],
        [c, h],
        [0, h / 2],
      ]),
    room: even(0.6, 0),
  },
  burst: {
    path(w, h, c) {
      const deep = c * 0.8;
      const points: Point[] = [];
      for (const [x, y, dx, dy, length] of edges(w, h)) {
        const spikes = Math.max(2, Math.round(length / (c * 1.05)));
        const step = length / spikes;
        for (let i = 0; i < spikes; i++) {
          // Corners reach all the way out; the spikes between them do not.
          const short = i ? chance(i * 7 + dx + dy * 3) * deep * 0.45 : 0;
          const [tip, valley] = [step * i, step * (i + 0.5)];
          points.push(
            [x + dx * tip - dy * short, y + dy * tip + dx * short],
            [x + dx * valley - dy * deep, y + dy * valley + dx * deep],
          );
        }
      }
      return polygon(points);
    },
    room: even(0.85, 0.75),
  },
  wave: {
    path(w, h, c) {
      const deep = c * 0.3;
      const count = Math.max(2, Math.round(w / (c * 1.7)));
      const step = w / count;
      const crest = (side: 1 | -1) =>
        `q${at((side * step) / 4)} ${at(-side * deep * 2)} ${at((side * step) / 2)} 0t${at((side * step) / 2)} 0`;
      return `M0 ${at(deep)}${crest(1).repeat(count)}V${at(h - deep)}${crest(-1).repeat(count)}Z`;
    },
    room: even(0, 0.32),
  },
  octagon: {
    path: (w, h, c) =>
      polygon([
        [c, 0],
        [w - c, 0],
        [w, c],
        [w, h - c],
        [w - c, h],
        [c, h],
        [0, h - c],
        [0, c],
      ]),
    room: even(0.2, 0),
  },
  shard: {
    path: (w, h, c) =>
      polygon([
        [c * 0.15, c * 0.75],
        [w * 0.55, c * 0.3],
        [w, 0],
        [w - c * 0.75, h - c * 0.15],
        [w * 0.4, h - c * 0.4],
        [c * 0.7, h],
      ]),
    room: even(0.75, 0.5),
  },
  receipt: {
    path(w, h, c) {
      const deep = c * 0.4;
      const teeth = Math.max(3, Math.round(w / (c * 0.75)));
      const step = w / teeth;
      const row = (edge: number, inner: number): Point[] =>
        Array.from({ length: teeth }, (_, i): Point[] => [
          [step * i, inner],
          [step * (i + 0.5), edge],
        ])
          .flat()
          .concat([[w, inner]]);
      return polygon([...row(0, deep), ...row(h, h - deep).reverse()]);
    },
    room: even(0, 0.4),
  },
  label: {
    path(w, h, c) {
      const cut = Math.min(c, h * 0.36);
      const r = c * 0.22;
      const x = c * 0.85;
      return (
        polygon([
          [c * 0.9, 0],
          [w, 0],
          [w, h],
          [c * 0.9, h],
          [0, h - cut],
          [0, cut],
        ]) +
        `M${at(x - r)} ${at(h / 2)}a${at(r)} ${at(r)} 0 1 0 ${at(2 * r)} 0a${at(r)} ${at(r)} 0 1 0 ${at(-2 * r)} 0Z`
      );
    },
    faces: true,
    room: [0, 0, 0, 0.9],
  },
  arrow: {
    path: (w, h, c) =>
      polygon([
        [0, 0],
        [w - c, 0],
        [w, h / 2],
        [w - c, h],
        [0, h],
        [c * 0.6, h / 2],
      ]),
    faces: true,
    room: [0, 0.7, 0, 0.6],
  },
  splat: {
    path(w, h, c) {
      const inset = c * 0.62;
      const points: Point[] = [];
      let drops = "";
      let seed = 5;
      for (const [x, y, dx, dy, length] of edges(w, h, inset)) {
        const spot = (along: number, far: number): Point => [
          Math.min(w, Math.max(0, x + dx * along + dy * far)),
          Math.min(h, Math.max(0, y + dy * along - dx * far)),
        ];
        let from = 0;
        while (from < length) {
          const wide = c * (0.5 + chance(seed++) * 1.1);
          // Most of the paint stays close, and some of it goes far.
          const out = inset * (0.12 + chance(seed++) ** 1.7 * 1.25);
          const [middle, half] = [from + wide / 2, wide * 0.36];
          points.push(
            spot(middle - half * 0.7, -c * 0.12),
            spot(middle - half, out * 0.75),
            spot(middle, out * 1.3),
            spot(middle + half, out * 0.75),
            spot(middle + half * 0.7, -c * 0.12),
          );
          if (chance(seed++) > 0.62 && out < inset * 0.6) {
            const r = c * (0.07 + chance(seed++) * 0.09);
            const [cx, cy] = spot(middle, inset - r * 1.1);
            drops += `M${at(cx - r)} ${at(cy)}a${at(r)} ${at(r)} 0 1 0 ${at(2 * r)} 0a${at(r)} ${at(r)} 0 1 0 ${at(-2 * r)} 0Z`;
          }
          from += wide;
        }
      }
      return soft(points) + drops;
    },
    room: even(0.75, 0.65),
  },
  drip: {
    path(w, h, c) {
      const r = c * 0.6;
      const deep = c * 0.95;
      const floor = h - deep;
      const drops = Math.max(2, Math.round(w / (c * 1.5)));
      const step = w / drops;
      let path = `M0 ${at(r)}Q0 0 ${at(r)} 0H${at(w - r)}Q${at(w)} 0 ${at(w)} ${at(r)}V${at(floor)}`;
      for (let i = drops - 1; i >= 0; i--) {
        const [right, left] = [step * (i + 1), step * i];
        const [a, b] = [right - step * 0.16, left + step * 0.3];
        const round = (a - b) / 2;
        const neck = floor + round * 0.4;
        const low = floor + deep * (0.35 + chance(i * 3 + 2) * 0.65);
        const belly = Math.max(neck, low - round);
        path +=
          `C${at(right)} ${at(floor)} ${at(a)} ${at(floor)} ${at(a)} ${at(neck)}V${at(belly)}` +
          `A${at(round)} ${at(round)} 0 0 1 ${at(b)} ${at(belly)}V${at(neck)}` +
          `C${at(b)} ${at(floor)} ${at(left)} ${at(floor)} ${at(left)} ${at(floor)}`;
      }
      return `${path}Z`;
    },
    room: [0, 0, 0.85, 0],
  },
  brush: {
    path: (w, h, c) =>
      polygon(frayed(w, h, c * 0.95, Math.max(3, c * 0.24), c * 0.5)),
    room: even(0.85, 0.05),
  },
  plank: {
    path: (w, h, c) =>
      polygon(frayed(w, h, c * 0.5, Math.max(6, c * 0.75), c * 0.9)),
    room: even(0.5, 0),
  },
  film: {
    path(w, h, c) {
      const hole = c * 0.44;
      const top = c * 0.26;
      const holes = Math.max(2, Math.floor(w / (hole * 2)));
      const step = w / holes;
      const q = hole * 0.25;
      const square = (x: number, y: number) =>
        `M${at(x + q)} ${at(y)}h${at(hole - 2 * q)}q${at(q)} 0 ${at(q)} ${at(q)}v${at(hole - 2 * q)}q0 ${at(q)} ${at(-q)} ${at(q)}h${at(2 * q - hole)}q${at(-q)} 0 ${at(-q)} ${at(-q)}v${at(2 * q - hole)}q0 ${at(-q)} ${at(q)} ${at(-q)}Z`;
      let path = `M0 0H${at(w)}V${at(h)}H0Z`;
      for (let i = 0; i < holes; i++) {
        const x = step * (i + 0.5) - hole / 2;
        path += square(x, top) + square(x, h - top - hole);
      }
      return path;
    },
    room: even(0, 0.85),
  },
  bone: {
    path(w, h, c) {
      const r = Math.min(c * 0.75, h / 3.8, w / 3.8);
      const s = r * 0.5;
      const reach = r * 1.866;
      const knob = (x: number, y: number) =>
        `A${at(r)} ${at(r)} 0 1 1 ${at(x)} ${at(y)}`;
      return `M${at(reach)} ${at(s)}H${at(w - reach)}${knob(w - s, reach)}V${at(h - reach)}${knob(w - reach, h - s)}H${at(reach)}${knob(s, h - reach)}V${at(reach)}${knob(reach, s)}Z`;
    },
    room: even(0.75, 0.4),
  },
  scroll: {
    path(w, h, c) {
      const roll = c * 0.62;
      const g = c * 0.26;
      const q = roll / 2;
      const end = (x: number, y: number) =>
        `A${at(q)} ${at(q)} 0 0 1 ${at(x)} ${at(y)}`;
      return `M0 ${at(q)}${end(roll, q)}V${at(g)}H${at(w - roll)}V${at(q)}${end(w, q)}V${at(h - q)}${end(w - roll, h - q)}V${at(h - g)}H${at(roll)}V${at(h - q)}${end(0, h - q)}ZM${at(roll)} ${at(g)}V${at(h - g)}M${at(w - roll)} ${at(g)}V${at(h - g)}`;
    },
    room: even(0.75, 0.32),
  },
  tab: {
    path(w, h, c) {
      const high = c * 0.75;
      const r = Math.min(c * 0.4, h / 4);
      const wide = Math.min(w * 0.42, c * 6);
      return `M0 ${at(r)}Q0 0 ${at(r)} 0H${at(wide - r)}Q${at(wide)} 0 ${at(wide + high * 0.4)} ${at(high * 0.5)}T${at(wide + high * 0.9 + r)} ${at(high)}H${at(w - r)}Q${at(w)} ${at(high)} ${at(w)} ${at(high + r)}V${at(h - r)}Q${at(w)} ${at(h)} ${at(w - r)} ${at(h)}H${at(r)}Q0 ${at(h)} 0 ${at(h - r)}Z`;
    },
    faces: true,
    room: [0.75, 0, 0, 0],
  },
  brackets: {
    path(w, h, c) {
      const l = Math.min(c * 1.1, w / 3, h / 2.6);
      const corner = (x: number, y: number, dx: number, dy: number) =>
        `M${at(x)} ${at(y + dy * l)}V${at(y)}H${at(x + dx * l)}`;
      return (
        corner(0, 0, 1, 1) +
        corner(w, 0, -1, 1) +
        corner(w, h, -1, -1) +
        corner(0, h, 1, -1)
      );
    },
    open: true,
    room: even(0.1, 0),
  },
} satisfies Partial<Record<FullLook["shape"], Drawing>>;

export type DrawnShape = keyof typeof DRAWINGS;
export const isDrawn = (shape: string): shape is DrawnShape =>
  shape in DRAWINGS;
export const drawingOf = (shape: DrawnShape): Drawing => DRAWINGS[shape];

/** Which corners of a plain box are round, clockwise from the top left. */
export const ROUND: Record<
  FullLook["corners"],
  readonly [number, number, number, number]
> = {
  all: [1, 1, 1, 1],
  top: [1, 1, 0, 0],
  bottom: [0, 0, 1, 1],
  left: [1, 0, 0, 1],
  right: [0, 1, 1, 0],
  leaf: [1, 0, 1, 0],
  petal: [0, 1, 0, 1],
  bubble: [1, 1, 1, 0],
};

/** The line around a plain box, or along some of its sides, `inset` pixels inside it. */
export function outlineOf(
  w: number,
  h: number,
  radii: readonly number[],
  sides: Edges,
  inset: number,
): string {
  const [l, t, r, b] = [inset, inset, w - inset, h - inset];
  if (sides.every(Boolean)) {
    const most = Math.max(0, Math.min(w, h) / 2 - inset);
    const [tl, tr, br, bl] = radii.map((radius) =>
      at(Math.min(most, Math.max(0, radius - inset))),
    ) as [number, number, number, number];
    return (
      `M${at(l + tl)} ${at(t)}H${at(r - tr)}A${tr} ${tr} 0 0 1 ${at(r)} ${at(t + tr)}` +
      `V${at(b - br)}A${br} ${br} 0 0 1 ${at(r - br)} ${at(b)}` +
      `H${at(l + bl)}A${bl} ${bl} 0 0 1 ${at(l)} ${at(b - bl)}` +
      `V${at(t + tl)}A${tl} ${tl} 0 0 1 ${at(l + tl)} ${at(t)}Z`
    );
  }
  const [top, right, bottom, left] = sides;
  return (
    (top ? `M0 ${at(t)}H${at(w)}` : "") +
    (right ? `M${at(r)} 0V${at(h)}` : "") +
    (bottom ? `M${at(w)} ${at(b)}H0` : "") +
    (left ? `M${at(l)} ${at(h)}V0` : "")
  );
}

/** Where a comic balloon's tail grows from, one letter being 40 units. */
const TAILS: Record<
  FullLook["tail"],
  { view: readonly [number, number]; edge: string }
> = {
  down: { view: [56, 40], edge: "M11 0C13 13 10 22 8 28C22 26 36 16 42 0" },
  up: { view: [56, 40], edge: "M11 40C13 27 10 18 8 12C22 14 36 24 42 40" },
  side: { view: [40, 44], edge: "M40 8C27 14 14 13 5 8C9 25 22 36 40 36" },
  thought: { view: [56, 40], edge: "" },
};

/** A tail that hangs from the box's inner edge and covers the piece of line it grows from. */
export function tail(
  kind: FullLook["tail"],
  fill: string,
  color: string,
  line: number,
): string {
  const { view, edge } = TAILS[kind];
  const stroke = `stroke="${color}" stroke-width="${line.toFixed(2)}" stroke-linejoin="round"`;
  const inner =
    kind === "thought"
      ? `<g fill="${fill}" ${line ? stroke : ""}><circle cx="25" cy="13" r="8"/><circle cx="12" cy="30" r="4.500"/></g>`
      : `<path d="${edge}Z" fill="${fill}"/>` +
        (line ? `<path d="${edge}" fill="none" ${stroke}/>` : "");
  return dataUrl(svgOf(...view, inner));
}
