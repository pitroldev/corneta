/** What hangs on, sits on or sticks to a box. Everything is measured in letters of the overlay. */
import { mix, toHsl } from "./color";
import { el } from "./dom";
import type { FullLook } from "./options";
import { STAMPS } from "./stamps";
import { dataUrl, svgOf } from "./textures";

export type DecorName = Exclude<FullLook["decor"], "none">;

/** How a piece moves when it is alive; box.css has the keyframes. */
type Life = "sway" | "perk" | "bob" | "flap" | "twinkle" | "flicker" | "blink";
type Art = (color: string) => string;

/** 22 units are one letter. */
type View = readonly [width: number, height: number];

/** One drawing, held by a point of the box: 0 is its left or its top and 1 the other end. */
interface Piece {
  view: View;
  art: Art;
  at: readonly [x: number, y: number];
  /** From that point to the middle of the drawing, in letters. */
  off: readonly [x: number, y: number];
  turn?: number;
  scale?: number;
  mirrored?: boolean;
  life?: Life;
  /** Where it turns around when it moves. */
  origin?: string;
}
/** A drawing that repeats along an edge. */
interface Run {
  view: View;
  art: Art;
  edge: "top" | "bottom";
  /** How much of it lies over the box, in letters. */
  lap: number;
  life?: Life;
  /** Drawn over the first one, for lights that take turns. */
  second?: Art;
}

interface Decor {
  /** The colour it has by itself; without one it takes the look's. */
  color?: string;
  pieces?: readonly Piece[];
  run?: Run;
  /** Room it takes around the box, in letters. */
  over?: number;
  under?: number;
  beside?: number;
  /** A single piece that can go to the other side. */
  moves?: true;
  /** Grows from behind the box. */
  behind?: true;
}

const dark = (color: string, by = 0.28) => mix("#120a05", color, by);
const pale = (color: string, by = 0.45) => mix("#ffffff", color, by);
const edge = (color: string) =>
  `stroke="${dark(color, 0.5)}" stroke-width="1.2" stroke-linejoin="round"`;

const ear = (
  view: View,
  outer: string,
  inner: string,
  off: readonly [number, number],
): readonly Piece[] => {
  const art: Art = (c) =>
    `<path d="${outer}" fill="${c}" ${edge(c)}/><path d="${inner}" fill="${toHsl(c)[2] > 0.75 ? "#ff9ec4" : pale(c, 0.55)}"/>`;
  return [
    {
      view,
      art,
      at: [0, 0],
      off,
      life: "perk",
      origin: "50% 100%",
    },
    {
      view,
      art,
      at: [1, 0],
      off: [-off[0], off[1]],
      mirrored: true,
      life: "perk",
      origin: "50% 100%",
    },
  ];
};

const flower = (x: number, y: number, r: number, c: string) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288]
    .map(
      (turn) =>
        `<ellipse cx="0" cy="${-r * 0.62}" rx="${r * 0.42}" ry="${r * 0.55}" transform="rotate(${turn})" fill="${c}" stroke="${dark(c, 0.3)}" stroke-width=".7"/>`,
    )
    .join(
      "",
    )}<circle r="${r * 0.32}" fill="#ffd84d" stroke="#c98a1f" stroke-width=".7"/></g>`;
const sprig = (x: number, y: number, turn: number) =>
  `<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 0C5-7 13-7 17 0 13 6 5 6 0 0z" fill="#4fae52" stroke="#2c6b33" stroke-width=".8"/>`;
const bouquet: Art = (c) =>
  sprig(12, 16, 150) +
  sprig(20, 13, -58) +
  sprig(26, 18, 18) +
  flower(13, 16, 8.5, c) +
  flower(27, 13, 6.5, pale(c, 0.35)) +
  flower(22, 23, 5.5, c);

const glint: Art = (c) =>
  `<path d="${STAMPS.glints}" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width=".5"/>`;
const screw: Art = (c) =>
  `<circle cx="6" cy="6" r="4.8" fill="${c}" stroke="${dark(c, 0.55)}"/><path d="M3 7.800 9 4.200" stroke="${dark(c, 0.7)}" stroke-width="1.4"/><path d="M2.900 4.300A3.600 3.600 0 0 1 6 2.400" stroke="${pale(c, 0.8)}" fill="none"/>`;
const strip: Art = (c) =>
  `<path d="M2 1h36l-2 2 2 2-2 2 2 2-2 2 2 2H2l2-2-2-2 2-2-2-2 2-2z" fill="${c}" opacity=".82"/><path d="M9 1h4l-5 12H4zM20 1h4l-5 12h-4zM31 1h4l-5 12h-4z" fill="#fff" opacity=".28"/>`;

const at = (x: number, y: number): Pick<Piece, "at"> => ({ at: [x, y] });

const DECOR: Record<DecorName, Decor> = {
  crown: {
    color: "#ffc933",
    over: 0.72,
    moves: true,
    pieces: [
      {
        view: [36, 25],
        art: (c) =>
          `<path d="M4 23 1.500 7.500l8.500 6L18 2l8 11.500 8.500-6L32 23z" fill="${c}" ${edge(c)}/><path d="M4.200 18h27.600l-.8 5H5z" fill="${dark(c, 0.22)}"/><path d="M6.500 12.500 5 9.500l5 3.600zM18 6l-3.500 5.500" stroke="${pale(c, 0.7)}" fill="none"/><g stroke="${dark(c, 0.5)}" stroke-width=".9"><circle cx="1.900" cy="7" r="1.700" fill="${pale(c, 0.5)}"/><circle cx="18" cy="2.600" r="2" fill="${pale(c, 0.5)}"/><circle cx="34.100" cy="7" r="1.700" fill="${pale(c, 0.5)}"/><circle cx="18" cy="20.500" r="1.900" fill="#e5383b"/><circle cx="10.500" cy="20.500" r="1.400" fill="#3aa0ff"/><circle cx="25.500" cy="20.500" r="1.400" fill="#3aa0ff"/></g>`,
        ...at(0, 0),
        off: [0.75, -0.4],
        turn: -10,
        life: "sway",
        origin: "50% 100%",
      },
    ],
  },
  halo: {
    color: "#ffe27a",
    over: 0.95,
    moves: true,
    pieces: [
      {
        view: [46, 18],
        art: (c) =>
          `<ellipse cx="23" cy="9" rx="17.500" ry="5" fill="none" stroke="${c}" stroke-width="6" opacity=".28"/><ellipse cx="23" cy="9" rx="17.500" ry="5" fill="none" stroke="${dark(c, 0.35)}" stroke-width="4"/><ellipse cx="23" cy="9" rx="17.500" ry="5" fill="none" stroke="${c}" stroke-width="2.800"/><path d="M7 7.500C10 4.800 17 4 23 4" stroke="#fff" fill="none" stroke-linecap="round"/>`,
        ...at(0.5, 0),
        off: [0, -0.62],
        life: "bob",
      },
    ],
  },
  cat: {
    over: 0.78,
    behind: true,
    pieces: ear(
      [22, 20],
      "M2 20 3.500 2.600Q3.800.8 5.600 1.800 15 7 20.500 20z",
      "M5.500 19.500 6 7Q12 10.500 15.500 19.500z",
      [0.9, -0.38],
    ),
  },
  bunny: {
    over: 1.42,
    behind: true,
    pieces: ear(
      [18, 36],
      "M4 36C-2 21 1.500 1.500 8.500 1.500S18 20 14.500 36z",
      "M6.500 34C3 21 5 6.500 8.800 6.500S14 21 12 34z",
      [1, -0.68],
    ),
  },
  bear: {
    over: 0.6,
    behind: true,
    pieces: ear(
      [22, 18],
      "M1.500 18V11a9.500 9.500 0 0 1 19 0v7z",
      "M6 18v-7a5 5 0 0 1 10 0v7z",
      [0.8, -0.24],
    ),
  },
  horns: {
    color: "#e5383b",
    over: 0.85,
    behind: true,
    pieces: [false, true].map((mirrored): Piece => ({
      view: [20, 22],
      art: (c) =>
        `<path d="M18 22C5 21-1 12 4 1.200 6 9 11 11.500 19 13z" fill="${c}" ${edge(c)}/><path d="M4.500 5C4 12 8 17.500 14 19.500" stroke="${pale(c, 0.55)}" fill="none" stroke-linecap="round"/>`,
      ...at(mirrored ? 1 : 0, 0),
      off: [mirrored ? -0.75 : 0.75, -0.36],
      mirrored,
      life: "perk",
      origin: "60% 100%",
    })),
  },
  bow: {
    over: 0.5,
    moves: true,
    pieces: [
      {
        view: [44, 28],
        art: (c) =>
          `<path d="M18 16 9 27l5 .5 2-3 2.500 2zM26 16l9 11-5 .5-2-3-2.500 2z" fill="${dark(c, 0.18)}" ${edge(c)}/><path d="M21 12C14 1 4 .5 2 4s-1 14 3 17 12-3 16-9zM23 12c7-11 17-11.500 19-8s1 14-3 17-12-3-16-9z" fill="${c}" ${edge(c)}/><path d="M17 12C12 8.500 8 7.500 5 8M17 13.500c-4 1-7 2.500-9 4.500M27 12c5-3.500 9-4.500 12-4M27 13.500c4 1 7 2.500 9 4.500" stroke="${dark(c, 0.35)}" fill="none" stroke-linecap="round"/><rect x="17.500" y="7" width="9" height="11" rx="4" fill="${pale(c, 0.25)}" ${edge(c)}/>`,
        ...at(1, 0),
        off: [-0.9, 0.05],
        turn: 10,
        life: "sway",
        origin: "50% 45%",
      },
    ],
  },
  party: {
    over: 1.15,
    moves: true,
    pieces: [
      {
        view: [28, 34],
        art: (c) =>
          `<path d="M14 7 25 32q-11 3.500-22 0z" fill="${c}" ${edge(c)}/><path d="M10.600 15 17 17.500l1.500 3.400L8.500 19.600zM7 23.500l13.200 1.600 1.500 3.400L5.200 27.700z" fill="${pale(c, 0.75)}"/><circle cx="14" cy="5.500" r="4.200" fill="${pale(c, 0.75)}" ${edge(c)}/>`,
        ...at(0, 0),
        off: [0.85, -0.58],
        turn: -16,
        life: "sway",
        origin: "50% 100%",
      },
    ],
  },
  santa: {
    color: "#d7263d",
    over: 0.92,
    moves: true,
    pieces: [
      {
        view: [44, 32],
        art: (c) =>
          `<path d="M7 25C8 9 18 1.500 27 3c8 1.500 11 8 12 15-4-5-7-6.500-9-6 3 4 3.500 8 3 13z" fill="${c}" ${edge(c)}/><path d="M29 12c-3 .5-5 2-6 5" stroke="${dark(c, 0.4)}" fill="none"/><rect x="3" y="22.500" width="34" height="8" rx="4" fill="#fff" stroke="#b9c4cf"/><circle cx="39" cy="20" r="4.300" fill="#fff" stroke="#b9c4cf"/>`,
        ...at(0, 0),
        off: [0.75, -0.36],
        turn: -12,
        life: "sway",
        origin: "40% 100%",
      },
    ],
  },
  phones: {
    over: 0.42,
    beside: 0.42,
    pieces: [false, true].map((mirrored): Piece => ({
      view: [18, 32],
      art: (c) =>
        `<path d="M9 8C9 4 11 1.500 16 1.500" stroke="${dark(c, 0.4)}" stroke-width="3" fill="none"/><rect x="2" y="7" width="13" height="23" rx="6" fill="${c}" ${edge(c)}/><rect x="10.500" y="9" width="6" height="19" rx="2.600" fill="${dark(c, 0.55)}"/><path d="M5.500 12v9" stroke="${pale(c, 0.6)}" stroke-width="1.800" stroke-linecap="round"/>`,
      ...at(mirrored ? 1 : 0, 0.5),
      off: [mirrored ? 0.06 : -0.06, 0],
      mirrored,
      life: "twinkle",
    })),
  },
  antenna: {
    over: 1.05,
    behind: true,
    moves: true,
    pieces: [
      {
        view: [48, 27],
        art: (c) =>
          `<path d="M24 25 6 5M24 25 42 5" stroke="${dark(c, 0.45)}" stroke-width="3.400" stroke-linecap="round"/><path d="M24 25 6 5M24 25 42 5" stroke="${c}" stroke-width="1.800" stroke-linecap="round"/><g fill="${c}" ${edge(c)}><circle cx="5" cy="4.500" r="3.400"/><circle cx="43" cy="4.500" r="3.400"/><path d="M16 27a8 6 0 0 1 16 0z"/></g>`,
        ...at(0.5, 0),
        off: [0, -0.56],
        life: "sway",
        origin: "50% 100%",
      },
    ],
  },
  wings: {
    color: "#ffffff",
    beside: 1.25,
    behind: true,
    pieces: [false, true].map((mirrored): Piece => ({
      view: [36, 40],
      art: (c) =>
        `<path d="M35 30C24 32 14 38 7 34c4-1 6-2.500 7-4.500C8 31 3 28 1.500 23.500c4 1.500 7 .8 8.500-1C4.500 21 1 16 1.500 10c3 4 6 5.500 9 5C6.500 11 5.500 5.500 7.500 1 15 9 29 8 35 16z" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width="1.200" stroke-linejoin="round"/><path d="M33 20C24 15 16 14 10.500 15M33 24c-9-2-16-3-23-1.500M33 28c-7 0-13 .5-19 1.500" stroke="${dark(c, 0.22)}" fill="none"/>`,
      ...at(mirrored ? 1 : 0, 0.5),
      off: [mirrored ? 0.6 : -0.6, -0.12],
      mirrored,
      life: "flap",
      origin: "100% 60%",
    })),
  },
  flowers: {
    color: "#ff8fc7",
    over: 0.45,
    under: 0.35,
    pieces: [
      {
        view: [44, 32],
        art: bouquet,
        ...at(0, 0),
        off: [0.35, -0.02],
        life: "sway",
      },
      {
        view: [44, 32],
        art: bouquet,
        ...at(1, 1),
        off: [-0.35, -0.02],
        turn: 180,
        life: "sway",
      },
    ],
  },
  sparkles: {
    color: "#ffe58a",
    over: 0.35,
    under: 0.25,
    pieces: (
      [
        [1, 0, -0.3, -0.02, 1],
        [1, 0, -1.15, -0.22, 0.5],
        [0, 1, 0.25, 0.06, 0.75],
        [0, 0, 0.1, 0.1, 0.46],
      ] as const
    ).map(([x, y, dx, dy, scale]): Piece => ({
      view: [24, 24],
      art: glint,
      ...at(x, y),
      off: [dx, dy],
      life: "twinkle",
      scale,
    })),
  },
  tape: {
    over: 0.2,
    pieces: [
      { view: [40, 14], art: strip, ...at(0, 0), off: [0.35, 0.1], turn: -38 },
      { view: [40, 14], art: strip, ...at(1, 0), off: [-0.35, 0.1], turn: 38 },
    ],
  },
  pin: {
    color: "#e5383b",
    over: 0.42,
    moves: true,
    pieces: [
      {
        view: [20, 26],
        art: (c) =>
          `<ellipse cx="13" cy="23" rx="5" ry="2" fill="#000" opacity=".28"/><path d="M9.500 14 10.500 24" stroke="#8d97a3" stroke-width="1.600" stroke-linecap="round"/><path d="M6 3h8l-1 6.500c3 1 4 3 3.500 5H3.500c-.5-2 .5-4 3.500-5z" fill="${c}" ${edge(c)}/><path d="M8 4.500 8.600 9" stroke="${pale(c, 0.7)}" stroke-linecap="round"/>`,
        ...at(0.5, 0),
        off: [0, 0.02],
        turn: 12,
        life: "sway",
        origin: "50% 92%",
      },
    ],
  },
  clip: {
    color: "#aeb9c6",
    over: 0.5,
    moves: true,
    pieces: [
      {
        view: [16, 34],
        art: (c) =>
          `<path d="M4.500 11v12a3.800 3.800 0 0 0 7.600 0V7a5 5 0 0 0-10 0v17" stroke="${dark(c, 0.55)}" stroke-width="3.200" fill="none" stroke-linecap="round" transform="translate(.8)"/><path d="M4.500 11v12a3.800 3.800 0 0 0 7.600 0V7a5 5 0 0 0-10 0v17" stroke="${c}" stroke-width="1.800" fill="none" stroke-linecap="round" transform="translate(.8)"/>`,
        ...at(0, 0),
        off: [0.85, 0.2],
        turn: -6,
        life: "sway",
        origin: "50% 20%",
      },
    ],
  },
  screws: {
    color: "#c3cbd6",
    pieces: (
      [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const
    ).map(([x, y], i): Piece => ({
      view: [12, 12],
      art: screw,
      ...at(x, y),
      off: [x ? -0.32 : 0.32, y ? -0.32 : 0.32],
      turn: i * 55,
    })),
  },
  cobweb: {
    color: "#eceaf2",
    pieces: [
      {
        view: [56, 48],
        art: (c) =>
          `<g fill="none" stroke="${c}" stroke-width="1.100" opacity=".85"><path d="M56 0H2M56 0 14 17M56 0 26 34M56 0 44 46M56 0v46"/><path d="M42 0q-1 4 2.500 5-1.500 4 2.500 5.500 1 4 5 4.500 1 3 4 1.500M28 0q0 7 4.500 10-1 7 4 10 3 7 10 9 2 5 9.500 3M14 0q0 10 7 14.500-1 10 6 14.500 6 9 17 11.500 4 6 12 3"/></g>`,
        ...at(1, 0),
        off: [-1.27, 1.09],
      },
      {
        view: [14, 34],
        art: () =>
          '<path d="M7 0v20" stroke="#eceaf2" stroke-width=".8"/><ellipse cx="7" cy="25" rx="3.600" ry="4.200" fill="#1a1420"/><circle cx="7" cy="20" r="2.300" fill="#1a1420"/><path d="M4 23 .8 20M4 25H0M4 27l-3 3M10 23l3.200-3M10 25h4M10 27l3 3" stroke="#1a1420" stroke-width="1"/><circle cx="6.200" cy="19.600" r=".5" fill="#ff5a5a"/><circle cx="7.800" cy="19.600" r=".5" fill="#ff5a5a"/>',
        ...at(1, 0),
        off: [-2.3, 0.75],
        life: "bob",
      },
    ],
  },
  snow: {
    color: "#ffffff",
    over: 0.34,
    run: {
      view: [88, 20],
      art: (c) =>
        `<path d="M0 8C6 2 14 1 22 4s14-3 24 0 12 3 20 0 16-1 22 4v5c-3 0-4 3-7 3s-4-3-7-3-3 6-7 6-4-6-8-6-5 2-9 2-4-2-8-2-3 5-6 5-4-5-8-5-5 3-9 3-4-3-8-3-5 1-11 0z" fill="${c}"/><path d="M0 13c6 1 7 0 11 0s4 3 8 3 5-3 9-3 5 5 8 5 2-5 6-5 4 2 8 2 5-2 9-2 4 6 8 6 4-6 7-6 4 3 7 3 4-3 7-3" stroke="${mix("#5aa7ff", c, 0.4)}" stroke-width="1.200" fill="none"/>`,
      edge: "top",
      lap: 0.52,
    },
  },
  icicles: {
    color: "#d4f1ff",
    under: 0.85,
    run: {
      view: [72, 24],
      art: (c) =>
        `<defs><linearGradient id="i" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${mix("#3f9fe0", c, 0.35)}"/></linearGradient></defs><path d="M0 0h72v3l-4 9-4-8-5 19-6-19-4 8-4-8-5 14-5-14-4 7-4-7-6 18-5-18-4 9-4-8z" fill="url(#i)" stroke="${mix("#3f9fe0", c, 0.45)}" stroke-width=".7"/>`,
      edge: "bottom",
      lap: 0.16,
    },
  },
  lights: {
    over: 0.62,
    run: {
      view: [88, 22],
      art: () =>
        `<path d="M0 3Q22 15 44 5T88 3" stroke="#1f3b2a" stroke-width="1.600" fill="none"/>${bulb(11, 8.5, "#ff4d4d")}${bulb(55, 4.5, "#4db5ff")}`,
      second: () => `${bulb(33, 9, "#ffd23f")}${bulb(77, 7, "#4ddc7a")}`,
      edge: "top",
      lap: 0.42,
      life: "blink",
    },
  },
  bunting: {
    under: 0.92,
    run: {
      view: [96, 24],
      art: (c) =>
        `<path d="M0 1.500Q24 7 48 1.500T96 1.500" stroke="#efe6d2" stroke-width="1.300" fill="none"/>${flag(5, 3, c)}${flag(29, 4, "#ffffff")}${flag(53, 1.5, mix("#ffffff", c, 0.3))}${flag(77, 1.2, dark(c, 0.3))}`,
      edge: "bottom",
      lap: 0.1,
    },
  },
  grass: {
    color: "#5cbf4a",
    over: 0.5,
    run: {
      view: [66, 18],
      art: (c) =>
        `<path d="M0 18V9l3 4 2-9 3 8 3-10 2 9 4-7 1 9 4-11 2 10 4-6 2 7 3-10 3 9 3-7 2 8 4-10 2 9 4-7 2 8 3-9 3 8 2-6 3 6 2 3V18z" fill="${dark(c, 0.3)}"/><path d="M0 18v-5l4-6 2 7 4-8 3 8 4-6 2 7 5-9 2 8 4-6 3 7 4-8 2 8 5-7 2 8 4-9 3 8 4-6 3 7 3-4 3 3V18z" fill="${c}"/>`,
      edge: "top",
      lap: 0.32,
    },
  },
  flames: {
    color: "#ff7a1a",
    over: 0.92,
    behind: true,
    run: {
      view: [66, 28],
      art: (c) =>
        `<path d="M0 28V16C3 18 5 14 4 8c5 3 6 8 6 11 3-4 4-11 1-18 8 4 11 12 10 18 3-2 4-6 3-10 5 3 7 7 6 11 3-3 5-9 3-15 7 4 9 10 8 16 3-2 4-6 3-11 5 3 6 8 6 12 3-3 4-7 3-12 6 3 9 8 9 14 2-1 3-4 4-8V28z" fill="${c}"/><path d="M0 28v-6c4 0 5-3 5-6 4 2 5 5 5 8 4-3 5-7 4-12 5 4 7 9 6 13 3-1 4-4 4-7 4 2 5 5 5 8 3-2 5-6 4-11 5 4 6 8 5 12 3-1 4-4 4-7 4 2 5 5 4 8 4-2 5-5 5-9 4 3 6 6 6 10 3 0 4-2 5-5V28z" fill="${mix("#ffe14d", c, 0.72)}"/>`,
      edge: "top",
      lap: 0.34,
      life: "flicker",
    },
  },
  slime: {
    color: "#7ddc3a",
    over: 0.24,
    run: {
      view: [88, 26],
      art: (c) =>
        `<path d="M0 5C8 1 16 4 24 3s14-3 24 0 14 1 22 0 12 0 18 2v6c-4 0-4 10-8 10s-3-10-8-10-4 5-8 5-4-5-8-5-3 14-7.500 14S52 11 47 11s-4 6-8 6-4-6-8-6-3 9-7 9-4-9-8-9-4 4-8 4-4-4-8-4z" fill="${c}" ${edge(c)}/><path d="M5 7c6-3 10-1 14-1M50 6c6 1 10 0 14 0" stroke="${pale(c, 0.75)}" stroke-width="1.600" fill="none" stroke-linecap="round"/>`,
      edge: "top",
      lap: 0.92,
    },
  },
};

function bulb(x: number, y: number, c: string): string {
  return `<circle cx="${x}" cy="${y + 7}" r="8" fill="${c}" opacity=".25"/><path d="M${x - 2} ${y - 1}h4v3h-4z" fill="#1f3b2a"/><path d="M${x} ${y + 12}c-4-2-4.600-5-4-7.500.5-2 2-2.700 4-2.700s3.500.7 4 2.700c.6 2.500 0 5.500-4 7.500z" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width=".8"/>`;
}
function flag(x: number, y: number, c: string): string {
  return `<path d="M${x} ${y}h15v17l-7.500-5.500L${x} ${y + 17}z" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width=".7"/>`;
}

export const canMoveDecor = (name: FullLook["decor"]): boolean =>
  name !== "none" && !!DECOR[name].moves;

export const canLiveDecor = (name: FullLook["decor"]): boolean => {
  if (name === "none") return false;
  const { pieces = [], run } = DECOR[name];
  return !!run?.life || pieces.some(({ life }) => life);
};

/** Christmas lights are of every colour already. */
export const canColorDecor = (name: FullLook["decor"]): boolean =>
  name !== "none" && name !== "lights";

/** Room a decoration takes outside the box, in letters: over it, under it and on each side. */
export function decorRoom({
  decor,
  decorSize,
}: Pick<FullLook, "decor" | "decorSize">): readonly [
  over: number,
  under: number,
  beside: number,
] {
  if (decor === "none") return [0, 0, 0];
  const { over = 0, under = 0, beside = 0 } = DECOR[decor];
  const size = decorSize / 100;
  return [over * size, under * size, beside * size];
}

export const decorColor = (name: DecorName, fallback: string): string =>
  DECOR[name].color ?? fallback;

/** Lengths in letters, larger or smaller with the decoration. */
const long = (letters: number) =>
  `calc(var(--unit) * var(--decor-size) * ${Number(letters.toFixed(3))})`;
const LETTER = 22;
const SPOT = { left: 0, center: 0.5, right: 1 } as const;

function piece(
  {
    view,
    art,
    at: spot,
    off,
    turn = 0,
    scale = 1,
    mirrored,
    life,
    origin,
  }: Piece,
  color: string,
  side: keyof typeof SPOT | null,
): HTMLElement {
  const dy = off[1];
  let [ax, dx] = [spot[0], off[0]];
  let flipped = mirrored ?? false;
  let turned = turn;
  if (side) {
    // On the other side it looks the other way, and in the middle it stands straight.
    const to = SPOT[side];
    if (ax !== 0.5 && to !== ax) {
      dx = to === 0.5 ? 0 : -dx;
      turned = to === 0.5 ? 0 : -turn;
      flipped = to !== 0.5;
    } else if (ax === 0.5 && to !== 0.5) dx = to ? -1 : 1;
    ax = to;
  }
  const [w, h] = view.map((n) => (n / LETTER) * scale);
  const holder = el("i", "ov-piece", el("i"));
  const inner = holder.firstElementChild as HTMLElement;
  holder.style.cssText =
    `left:calc(${ax * 100}% + ${long(dx - w! / 2)});top:calc(${spot[1] * 100}% + ${long(dy - h! / 2)});` +
    `width:${long(w!)};height:${long(h!)};` +
    `transform:${flipped ? "scaleX(-1) " : ""}rotate(${flipped && !mirrored ? -turned : turned}deg)`;
  inner.style.background = `${dataUrl(svgOf(...view, art(color)))} center / 100% 100% no-repeat`;
  if (origin) inner.style.transformOrigin = origin;
  if (life) inner.dataset.life = life;
  return holder;
}

function run(
  { view, art, edge: side, lap, life, second }: Run,
  color: string,
): HTMLElement[] {
  // A repeated drawing mixes its first and last rows, so they stay empty.
  const free = 3;
  const tile = [view[0], view[1] + free * 2] as const;
  const [w, h] = tile.map((n) => n / LETTER) as [number, number];
  return [art, ...(second ? [second] : [])].map((draw, i) => {
    const strip = el("i", "ov-run");
    const drawing = `<g transform="translate(0 ${free})">${draw(color)}</g>`;
    strip.style.cssText =
      `${side}:${long(lap + free / LETTER - h)};height:${long(h)};` +
      `background:${dataUrl(svgOf(...tile, drawing))} 0 0 / ${long(w)} 100% repeat-x;` +
      `background-repeat:round no-repeat`;
    if (life) strip.dataset.life = life;
    if (second) strip.dataset.turn = String(i);
    return strip;
  });
}

/** The decoration's drawings, by whether they go behind the box or over it. */
export function decorate(
  look: FullLook,
  color = "#ffffff",
): Record<"behind" | "over", HTMLElement[]> {
  if (look.decor === "none") return { behind: [], over: [] };
  const { pieces = [], run: line, moves, behind } = DECOR[look.decor];
  const side = moves && look.decorSide !== "auto" ? look.decorSide : null;
  const holder = el(
    "i",
    "ov-decor",
    ...pieces.map((one) => piece(one, color, side)),
    ...(line ? run(line, color) : []),
  );
  holder.dataset.alive = String(look.decorAlive);
  return behind
    ? { behind: [holder], over: [] }
    : { behind: [], over: [holder] };
}
