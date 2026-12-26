/** Flat drawings that stand for the stream behind an overlay, and the part of them a preview shows. */
import type { CSSProperties } from "react";
import type { Surface } from "../../../overlay/look";
import { placeOf } from "../../../overlay/settings";
import type { AppSettings } from "../../../lib/types";

export const SCREEN = { width: 1920, height: 1080 };

const draw = (inner: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${inner}</svg>`,
  )}`;
const box = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const ball = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const heart = (x: number, fill: string) =>
  `<path transform="translate(${x} 48) scale(2.4)" fill="${fill}" d="M12 20.5C5 15.8 2.5 12.6 2.5 9A5 5 0 0 1 12 6.7 5 5 0 0 1 21.5 9c0 3.6-2.5 6.8-9.5 11.5z"/>`;
const pine = (x: number, y: number, size: number, fill: string) =>
  shape(
    `M${x} ${y - size * 2.2}l${size * 0.7} ${size}h-${size * 0.35}l${size * 0.6} ${size * 1.2}h-${size * 1.9}l${size * 0.6}-${size * 1.2}h-${size * 0.35}z`,
    fill,
  );
const cloud = (x: number, y: number, s: number) =>
  shape(
    `M${x} ${y}a${s} ${s} 0 0 1 ${s * 1.4}-${s * 1.2}a${s * 1.5} ${s * 1.5} 0 0 1 ${s * 2.8} ${s * 0.1}a${s * 1.05} ${s * 1.05} 0 0 1 ${s * 1.4} ${s * 1.1}z`,
    "#ffffff",
  );
const row = <T>(items: readonly T[], make: (item: T, i: number) => string) =>
  items.map(make).join("");

const NIGHT = draw(
  box(0, 0, 1920, 1080, "#171d36") +
    ball(1390, 250, 104, "#f0e6c6") +
    ball(1432, 220, 90, "#171d36") +
    row(
      [
        [130, 190],
        [310, 90],
        [520, 230],
        [700, 120],
        [880, 60],
        [1010, 260],
        [1180, 130],
        [1640, 110],
        [1780, 280],
        [230, 360],
        [610, 380],
        [1560, 390],
      ],
      ([x, y]) => box(x!, y!, 7, 7, "#c9d2ee"),
    ) +
    shape(
      "M0 780 260 470 430 640 700 400 960 700 1180 500 1450 740 1690 520 1920 700V1080H0Z",
      "#232d52",
    ) +
    shape(
      "M1250 700V520h36v-36h36v36h44v-36h36v36h44v-36h36v36h36v180Z",
      "#1b2342",
    ) +
    box(1334, 596, 28, 48, "#f5b942") +
    box(1420, 566, 20, 30, "#f5b942") +
    shape(
      "M0 850C300 760 520 800 780 836S1380 790 1920 860V1080H0Z",
      "#1b2342",
    ) +
    row(
      [
        [70, 900, 74],
        [190, 930, 96],
        [1600, 905, 84],
        [1740, 935, 104],
        [1860, 900, 70],
      ],
      ([x, y, size]) => pine(x!, y!, size!, "#12182f"),
    ) +
    box(560, 690, 330, 46, "#38477a") +
    box(560, 678, 330, 18, "#58b06a", 6) +
    box(1010, 590, 230, 46, "#38477a") +
    box(1010, 578, 230, 18, "#58b06a", 6) +
    box(0, 936, 1920, 144, "#26315a") +
    box(0, 922, 1920, 24, "#58b06a") +
    box(690, 574, 56, 62, "#e5484d", 10) +
    box(698, 536, 42, 44, "#f1c7a0", 10) +
    box(694, 526, 50, 18, "#5b3a29", 6) +
    box(696, 636, 18, 42, "#2f4bb3") +
    box(722, 636, 18, 42, "#2f4bb3") +
    row([1050, 1110, 1170], (x) => ball(x, 530, 17, "#ffd23f")) +
    heart(56, "#e5484d") +
    heart(124, "#e5484d") +
    heart(192, "#4a3350") +
    box(1610, 62, 250, 40, "#0f1428", 20) +
    box(1618, 70, 150, 24, "#58b06a", 12),
);

const DAY = draw(
  box(0, 0, 1920, 1080, "#93d8f3") +
    ball(1580, 210, 116, "#ffe28a") +
    cloud(180, 260, 58) +
    cloud(860, 170, 46) +
    cloud(1230, 330, 38) +
    shape(
      "M0 760C260 560 520 620 760 730S1260 520 1560 640 1810 690 1920 650V1080H0Z",
      "#8bd48a",
    ) +
    shape(
      "M0 880C320 740 620 830 960 850S1560 760 1920 870V1080H0Z",
      "#5db865",
    ) +
    row([260, 1500, 1690], (x) => pine(x, 880, 84, "#3b8f52")) +
    row([700, 784, 868], (x, i) =>
      i === 1
        ? box(x, 560, 80, 80, "#ffcf3f", 10) +
          box(x + 30, 578, 20, 28, "#a8641f", 4) +
          box(x + 30, 612, 20, 12, "#a8641f", 4)
        : box(x, 560, 80, 80, "#d2824a", 10) +
          box(x + 8, 594, 64, 8, "#a8602f"),
    ) +
    box(1180, 760, 130, 170, "#3fa35b") +
    box(1160, 740, 170, 48, "#52bd6e", 8) +
    box(0, 926, 1920, 154, "#dba968") +
    box(0, 910, 1920, 30, "#6fcf6a") +
    row([140, 520, 900, 1280, 1660], (x) =>
      box(x, 990, 120, 18, "#c18c4c", 9),
    ) +
    box(560, 834, 62, 66, "#e5484d", 12) +
    box(568, 792, 46, 48, "#f3cba5", 12) +
    box(562, 782, 62, 18, "#e5484d", 6) +
    box(566, 884, 20, 30, "#3a55c4") +
    box(596, 884, 20, 30, "#3a55c4") +
    heart(56, "#e5484d") +
    heart(124, "#e5484d") +
    heart(192, "#e5484d") +
    box(1610, 62, 250, 40, "#ffffff", 20) +
    box(1618, 70, 190, 24, "#ff8a3d", 12),
);

const BOOKS = [
  "#e07a5f",
  "#f2cc8f",
  "#81b29a",
  "#5b7db1",
  "#c9566b",
  "#e8b04a",
] as const;
const TALK = draw(
  box(0, 0, 1920, 1080, "#4a3b5c") +
    box(0, 0, 1920, 90, "#403250") +
    box(1290, 190, 460, 24, "#2f2440") +
    row(BOOKS, (color, i) =>
      box(1322 + i * 46, 96 + (i % 3) * 14, 36, 94 - (i % 3) * 14, color, 4),
    ) +
    box(1640, 120, 72, 70, "#2f7f7a", 10) +
    box(1290, 420, 460, 24, "#2f2440") +
    ball(1380, 368, 52, "#5aa469") +
    box(1346, 384, 68, 36, "#c97b4a", 6) +
    box(1500, 330, 190, 90, "#1f1930", 8) +
    box(1512, 342, 166, 66, "#7c5cff", 4) +
    box(170, 160, 330, 420, "#2f2440", 12) +
    box(188, 178, 294, 384, "#8ecbe8", 4) +
    box(188, 430, 294, 132, "#6c8fb8") +
    box(326, 178, 18, 384, "#2f2440") +
    ball(610, 300, 66, "#ffd58a") +
    box(604, 360, 12, 250, "#2f2440") +
    shape("M610 1080C620 850 760 772 960 772S1300 850 1310 1080Z", "#2f7f7a") +
    box(900, 690, 120, 120, "#c98a64", 40) +
    shape(
      "M800 520C800 390 870 330 960 330S1120 390 1120 520C1120 650 1050 740 960 740S800 650 800 520Z",
      "#dda27c",
    ) +
    shape(
      "M784 520C770 350 860 280 966 284S1156 370 1136 520C1120 470 1100 440 1070 420 990 440 880 430 846 416 820 440 800 480 784 520Z",
      "#33231f",
    ) +
    ball(904, 536, 13, "#2a1c18") +
    ball(1016, 536, 13, "#2a1c18") +
    shape(
      "M912 624C940 656 980 656 1008 624 990 672 930 672 912 624Z",
      "#8f3f3c",
    ) +
    box(762, 470, 46, 120, "#f3eee6", 20) +
    box(1112, 470, 46, 120, "#f3eee6", 20) +
    `<path d="M784 480C770 230 1150 230 1136 480" fill="none" stroke="#f3eee6" stroke-width="26"/>` +
    `<path d="M1330 1080 1240 860 1120 760" fill="none" stroke="#1f1930" stroke-width="20"/>` +
    box(1060, 700, 92, 70, "#1f1930", 26) +
    box(0, 1000, 1920, 80, "#7a4f35") +
    box(0, 1000, 1920, 14, "#8f6143"),
);

const PLAIN = draw(
  `<pattern id="p" width="80" height="80" patternUnits="userSpaceOnUse">${box(0, 0, 80, 80, "#5a5a60")}${box(0, 0, 40, 40, "#66666d")}${box(40, 40, 40, 40, "#66666d")}</pattern>` +
    box(0, 0, 1920, 1080, "url(#p)"),
);

export const SCENES = { night: NIGHT, day: DAY, talk: TALK, plain: PLAIN };
export type SceneId = keyof typeof SCENES;
export const SCENE_IDS = Object.keys(SCENES) as SceneId[];

/** A part of the screen, in stream pixels. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The corner or the middle of the screen where an overlay is. */
export function regionOf(
  settings: AppSettings,
  surface: Surface,
  { width, height }: Pick<Region, "width" | "height">,
): Region {
  const place = placeOf(settings, surface);
  const [right, down] = [SCREEN.width - width, SCREEN.height - height];
  return {
    x: place.endsWith("left") ? 0 : place.endsWith("right") ? right : right / 2,
    y: place.startsWith("top")
      ? 0
      : place.startsWith("bottom")
        ? down
        : down / 2,
    width,
    height,
  };
}

const percent = (at: number, room: number) =>
  `${room > 0 ? (at / room) * 100 : 0}%`;

/** A picture of the whole screen, cut to a region. */
export const cutOut = (
  picture: string,
  { x, y, width, height }: Region,
): CSSProperties => ({
  backgroundImage: `url("${picture}")`,
  backgroundSize: `${(SCREEN.width / width) * 100}% ${(SCREEN.height / height) * 100}%`,
  backgroundPosition: `${percent(x, SCREEN.width - width)} ${percent(y, SCREEN.height - height)}`,
});
