/** What flies across the whole screen when something worth celebrating happens. */
import { mix } from "./color";
import { el, prefersStillness } from "./dom";
import type { FullLook } from "./options";
import { STAMPS, type Stamp } from "./stamps";

type Party = Exclude<FullLook["party"], "none">;
type Source = Exclude<FullLook["partyFrom"], "auto">;
type Range = readonly [least: number, most: number];

/** Lengths are pixels of a 1080 px tall screen and times are seconds. */
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  color: string;
  after: number;
  lasts: number;
}
interface Pen {
  ctx: CanvasRenderingContext2D;
  /** Drawn by whoever sent the emoji's font, so it is made into a picture only once. */
  emoji: HTMLCanvasElement;
}
interface Show {
  /** How many at once. */
  count: number;
  size: Range;
  /** Speed at which it ends up falling; what rises has a negative one. */
  weight: number;
  /** How soon the air takes over. */
  drag: number;
  /** Speed when it bursts out of somewhere. */
  force: Range;
  /** Time over which they leave. */
  spread: number;
  lasts: Range;
  spin?: number;
  /** Side to side on the way, in pixels. */
  sway?: number;
  from: Source;
  /** To every side, instead of upwards. */
  round?: true;
  /** What it has by itself; the others take the channel's. */
  colors?: readonly string[];
  draw(pen: Pen, bit: Bit, t: number): void;
}

/** Where the box is and how large the screen is, in the same pixels. */
interface Scene {
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  height: number;
}

const between = ([from, to]: Range) => from + Math.random() * (to - from);
const { PI, cos, sin, abs, exp, hypot, atan2 } = Math;

const paths = new Map<Stamp, Path2D>();
/** A drawing of 24 units, in the middle and as large as the bit. */
function stamp({ ctx }: Pen, name: Stamp, size: number) {
  let path = paths.get(name);
  if (!path) paths.set(name, (path = new Path2D(STAMPS[name])));
  ctx.scale(size / 24, size / 24);
  ctx.translate(-12, -12);
  ctx.fill(path, "evenodd");
}
const stamped =
  (name: Stamp, turns: "spins" | "rocks" = "spins"): Show["draw"] =>
  (pen, { size, turn, spin }, t) => {
    pen.ctx.rotate(
      turns === "spins" ? turn + spin * t : sin(turn + t * 2.4) * 0.35,
    );
    stamp(pen, name, size);
  };
const emoji: Show["draw"] = (
  { ctx, emoji: drawing },
  { size, turn, spin },
  t,
) => {
  ctx.rotate(sin(turn) * 0.4 + spin * t);
  ctx.drawImage(drawing, -size / 2, -size / 2, size, size);
};
/** Something flat that turns in the air. */
const flutter = ({ ctx }: Pen, { turn, spin }: Bit, t: number) => {
  ctx.rotate(turn + spin * t * 0.4);
  ctx.scale(1, cos(turn + spin * t));
};

const SHOWS: Record<Exclude<Party, "fireworks" | "shock" | "bolts">, Show> = {
  confetti: {
    count: 170,
    size: [9, 17],
    weight: 330,
    drag: 2.2,
    force: [420, 1250],
    spread: 0.35,
    lasts: [2.4, 3.8],
    spin: 9,
    from: "box",
    draw(pen, bit, t) {
      const { ctx } = pen;
      const { size, turn } = bit;
      flutter(pen, bit, t);
      if (turn % 1 < 0.7)
        return ctx.fillRect(-size / 2, -size / 3, size, size * 0.62);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.42, 0, 7);
      ctx.fill();
    },
  },
  ribbons: {
    count: 46,
    size: [70, 150],
    weight: 210,
    drag: 1.9,
    force: [500, 1300],
    spread: 0.4,
    lasts: [2.8, 4.2],
    spin: 1.6,
    from: "box",
    draw({ ctx }, { size, turn, spin }, t) {
      ctx.rotate(turn + spin * t * 0.6);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const along = i / 14 - 0.5;
        // The curls close and open as it falls.
        const curl = sin(i * 1.15 + turn + t * 7) * size * 0.11;
        ctx.lineTo(along * size, curl * (1 - abs(along) * 0.6));
      }
      ctx.stroke();
    },
  },
  sparks: {
    count: 130,
    size: [3, 6.5],
    weight: 420,
    drag: 1.1,
    force: [260, 1300],
    spread: 0.25,
    lasts: [0.6, 1.4],
    from: "box",
    round: true,
    draw({ ctx }, { size, vx, vy }, t) {
      ctx.rotate(
        atan2(
          vy * exp(-1.1 * t) + 420 * (1 - exp(-1.1 * t)),
          vx * exp(-1.1 * t),
        ),
      );
      streak(ctx, size, 7);
    },
  },
  stars: {
    count: 70,
    size: [22, 58],
    weight: 260,
    drag: 2.1,
    force: [400, 1400],
    spread: 0.3,
    lasts: [1.8, 3],
    spin: 4,
    from: "box",
    round: true,
    draw: stamped("stars"),
  },
  coins: {
    count: 90,
    size: [30, 52],
    weight: 1250,
    drag: 0.9,
    force: [620, 1500],
    spread: 0.8,
    lasts: [1.8, 2.8],
    spin: 9,
    from: "box",
    colors: ["#ffc933", "#ffd95e", "#f2b01e"],
    draw({ ctx }, { size, turn, spin, color }, t) {
      const open = cos(turn + spin * t);
      const r = size / 2;
      ctx.rotate(sin(turn) * 0.5);
      ctx.fillStyle = mix("#6b3d00", color, 0.45);
      ellipse(ctx, sin(turn + spin * t) * r * 0.18, r * abs(open), r);
      ctx.fillStyle = color;
      ellipse(ctx, 0, r * abs(open), r);
      ctx.fillStyle = mix("#ffffff", color, 0.35);
      ellipse(ctx, 0, r * 0.72 * abs(open), r * 0.72);
      ctx.fillStyle = color;
      ellipse(ctx, 0, r * 0.58 * abs(open), r * 0.58);
    },
  },
  money: {
    count: 64,
    size: [74, 104],
    weight: 250,
    drag: 1.8,
    force: [500, 1300],
    spread: 1.6,
    lasts: [3, 4.6],
    spin: 3.4,
    sway: 70,
    from: "top",
    colors: ["#4fb36a", "#66c27e", "#3f9d59"],
    draw(pen, bit, t) {
      const { ctx } = pen;
      const [w, h] = [bit.size, bit.size * 0.48];
      flutter(pen, bit, t);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = mix("#ffffff", bit.color, 0.55);
      ctx.lineWidth = w * 0.03;
      ctx.strokeRect(-w * 0.44, -h * 0.4, w * 0.88, h * 0.8);
      ctx.fillStyle = mix("#ffffff", bit.color, 0.65);
      ellipse(ctx, 0, h * 0.26, h * 0.26);
      ctx.fillRect(-w * 0.38, -h * 0.05, w * 0.12, h * 0.1);
      ctx.fillRect(w * 0.26, -h * 0.05, w * 0.12, h * 0.1);
    },
  },
  hearts: {
    count: 52,
    size: [22, 58],
    weight: -260,
    drag: 1.4,
    force: [120, 520],
    spread: 1.3,
    lasts: [1.8, 3],
    sway: 18,
    from: "box",
    draw: stamped("hearts", "rocks"),
  },
  balloons: {
    count: 26,
    size: [74, 124],
    weight: -330,
    drag: 1.2,
    force: [200, 500],
    spread: 1.7,
    lasts: [3, 4.4],
    sway: 26,
    from: "bottom",
    draw({ ctx }, { size, turn, color }, t) {
      const r = size / 2;
      ctx.rotate(sin(turn + t * 1.6) * 0.09);
      ctx.strokeStyle = "#ffffff88";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.95);
      ctx.bezierCurveTo(
        r * 0.3 * sin(t * 2 + turn),
        r * 1.5,
        -r * 0.3,
        r * 1.9,
        r * 0.1,
        r * 2.5,
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 1.02);
      ctx.bezierCurveTo(-r * 1.15, r * 0.35, -r * 0.95, -r, 0, -r);
      ctx.bezierCurveTo(r * 0.95, -r, r * 1.15, r * 0.35, 0, r * 1.02);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.95);
      ctx.lineTo(-r * 0.12, r * 1.16);
      ctx.lineTo(r * 0.12, r * 1.16);
      ctx.fill();
      ctx.fillStyle = mix("#ffffff", color, 0.6);
      ctx.rotate(-0.5);
      ellipse(ctx, 0, r * 0.11, r * 0.24, -r * 0.52);
    },
  },
  bubbles: {
    count: 60,
    size: [22, 86],
    weight: -230,
    drag: 1.3,
    force: [140, 620],
    spread: 1.8,
    lasts: [2.4, 4],
    sway: 24,
    from: "bottom",
    colors: ["#bfe9ff", "#d9f4ff", "#ffd9f3", "#d6ffe8"],
    draw({ ctx }, { size, color }) {
      const r = size / 2;
      ctx.globalAlpha *= 0.28;
      ellipse(ctx, 0, r, r);
      ctx.globalAlpha /= 0.28;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, r * 0.07);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.95, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.rotate(-0.7);
      ellipse(ctx, 0, r * 0.24, r * 0.12, -r * 0.62);
    },
  },
  notes: {
    count: 40,
    size: [30, 62],
    weight: -230,
    drag: 1.3,
    force: [160, 620],
    spread: 1.4,
    lasts: [1.9, 3.2],
    sway: 34,
    from: "box",
    draw: stamped("notes", "rocks"),
  },
  emoji: {
    count: 60,
    size: [32, 72],
    weight: 420,
    drag: 1.7,
    force: [480, 1450],
    spread: 0.35,
    lasts: [2, 3.2],
    spin: 2.4,
    from: "box",
    draw: emoji,
  },
  rain: {
    count: 54,
    size: [34, 68],
    weight: 470,
    drag: 1.4,
    force: [400, 1200],
    spread: 1.6,
    lasts: [2.6, 3.4],
    spin: 0.9,
    from: "top",
    draw: emoji,
  },
  snow: {
    count: 130,
    size: [9, 34],
    weight: 210,
    drag: 1.6,
    force: [200, 760],
    spread: 2.6,
    lasts: [3, 5],
    spin: 1,
    sway: 36,
    from: "top",
    colors: ["#ffffff", "#e6f4ff", "#f7fbff"],
    draw(pen, bit, t) {
      if (bit.size > 20) return stamped("flakes")(pen, bit, t);
      ellipse(pen.ctx, 0, bit.size * 0.3, bit.size * 0.3);
    },
  },
  petals: {
    count: 90,
    size: [20, 40],
    weight: 190,
    drag: 1.7,
    force: [300, 1000],
    spread: 2.4,
    lasts: [3, 5],
    spin: 2.6,
    sway: 60,
    from: "top",
    colors: ["#ffb7d5", "#ff9cc6", "#ffd6e7"],
    draw(pen, bit, t) {
      flutter(pen, bit, t);
      stamp(pen, "petals", bit.size);
    },
  },
  leaves: {
    count: 70,
    size: [26, 52],
    weight: 230,
    drag: 1.6,
    force: [300, 1100],
    spread: 2.2,
    lasts: [3, 4.8],
    spin: 2.4,
    sway: 80,
    from: "top",
    colors: ["#e8772e", "#d9432f", "#f2b134", "#a8642a"],
    draw(pen, bit, t) {
      flutter(pen, bit, t);
      stamp(pen, "leaves", bit.size);
    },
  },
  bats: {
    count: 34,
    size: [48, 120],
    weight: -190,
    drag: 0.8,
    force: [320, 900],
    spread: 0.7,
    lasts: [2, 3.2],
    sway: 22,
    from: "box",
    round: true,
    colors: ["#1a1224", "#2b1b3d", "#0d0912"],
    draw(pen, { size, turn, vx }, t) {
      const { ctx } = pen;
      ctx.scale(1, 0.55 + 0.45 * sin(turn + t * 17));
      // A pale edge keeps it visible over a dark game.
      ctx.strokeStyle = "#b99be077";
      ctx.lineWidth = 0.8;
      ctx.rotate(Math.sign(vx) * 0.12);
      stamp(pen, "bats", size);
      ctx.stroke(paths.get("bats")!);
    },
  },
};

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  rx: number,
  ry: number,
  y = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, 7);
  ctx.fill();
}
/** A bright line with a glow, which costs much less than a blurred shadow. */
function streak(ctx: CanvasRenderingContext2D, size: number, long: number) {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.25;
  ctx.fillRect(-size * long, -size * 1.5, size * (long + 1.5), size * 3);
  ctx.globalAlpha = alpha;
  ctx.fillRect(-size * long, -size / 2, size * long, size);
}

/** Puts a bit where it starts, on its way. */
function launch(show: Show, from: Source, size: number, scene: Scene) {
  const { width, height } = scene;
  const { weight, drag, force } = show;
  const speed = between(force);
  const aim = (angle: number, by = speed) => ({
    vx: cos(angle) * by,
    vy: sin(angle) * by,
    lasts: between(show.lasts),
  });
  /** All the way to the other edge at the speed it falls or rises. */
  const cross = (down: 1 | -1) => {
    const pace = Math.max(150, abs(weight)) * between([0.75, 1.3]);
    return {
      vx: between([-40, 40]),
      vy: pace * down,
      lasts: Math.min(7, (height + size * 4) / pace),
    };
  };
  switch (from) {
    case "box":
      return {
        x: scene.x + between([-0.4, 0.4]) * scene.w,
        y: scene.y + between([-0.35, 0.35]) * scene.h,
        ...aim(
          show.round ? between([0, PI * 2]) : between([-PI * 0.94, -PI * 0.06]),
        ),
      };
    case "sides": {
      const left = Math.random() < 0.5;
      const angle = between([0.12, 0.42]) * PI;
      return {
        x: left ? -size : width + size,
        y: height * between([0.55, 0.95]),
        // Strong enough to reach the middle of the screen.
        ...aim(left ? -angle : angle - PI, width * drag * between([0.16, 0.5])),
      };
    }
    case "bottom":
      return {
        x: width * Math.random(),
        y: height + size * 2,
        ...(weight < 0
          ? cross(-1)
          : aim(
              between([-0.62, -0.38]) * PI,
              height * drag * between([0.5, 1.05]) + weight * 0.4,
            )),
      };
    case "top":
      return { x: width * between([-0.03, 1.03]), y: -size * 2, ...cross(1) };
  }
}

/** Parties whose bits can come from another side of the screen. */
export const isFlight = (party: FullLook["party"]): boolean => party in SHOWS;

/** Parties that take a while to enter the screen. */
export const isSlow = (party: FullLook["party"]): boolean =>
  /^(top|bottom)$/.test(SHOWS[party as keyof typeof SHOWS]?.from);

/** Emoji bring their own colours. */
export const hasColors = (party: FullLook["party"]): boolean =>
  party !== "none" && party !== "emoji" && party !== "rain";

type Frame = (time: number) => boolean;

/** Bits that each fly on their own. */
function flight(
  pen: Pen,
  look: FullLook,
  scene: Scene,
  colors: readonly string[],
): Frame {
  const show = SHOWS[look.party as keyof typeof SHOWS];
  const from = look.partyFrom === "auto" ? show.from : look.partyFrom;
  const long = look.partyLong / 100;
  const steady = from === "top" || from === "bottom";
  // What bursts does it again; what falls or rises keeps coming.
  const waves = steady ? 1 : Math.max(1, Math.round(long));
  const count = show.count * (look.partyAmount / 100) * (steady ? long : waves);
  const bits = Array.from(
    { length: Math.min(900, Math.round(count)) },
    (_, i): Bit => {
      const size = (between(show.size) * look.partySize) / 100;
      const start = launch(show, from, size, scene);
      return {
        ...start,
        size,
        turn: between([0, PI * 2]),
        spin: between([-1, 1]) * (show.spin ?? 0),
        color: colors[i % colors.length]!,
        after:
          Math.random() * show.spread * (steady ? long * 1.4 : 1) +
          (i % waves) * 0.9,
        lasts: start.lasts * (steady ? 1 : Math.min(1, long)),
      };
    },
  );
  const { ctx } = pen;
  const { drag } = show;
  /** Whatever comes from above has to come down, even what usually rises. */
  const weight = from === "top" ? abs(show.weight) : show.weight;
  return (time) => {
    let alive = false;
    for (const bit of bits) {
      const t = time - bit.after;
      if (t > bit.lasts) continue;
      alive = true;
      if (t < 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ((bit.lasts - t) / bit.lasts) * 3);
      ctx.fillStyle = bit.color;
      const air = (1 - exp(-drag * t)) / drag;
      const sway = show.sway ? sin(bit.turn + t * 2.1) * show.sway : 0;
      ctx.translate(
        bit.x + bit.vx * air + sway,
        bit.y + (bit.vy - weight) * air + weight * t,
      );
      show.draw(pen, bit, t);
      ctx.restore();
    }
    return alive;
  };
}

const CLIMB = 0.55;
/** Rockets that go up one after the other and open in the upper part of the screen. */
function fireworks(
  { ctx }: Pen,
  look: FullLook,
  scene: Scene,
  colors: readonly string[],
): Frame {
  const { width, height } = scene;
  const rockets = Array.from(
    {
      length: Math.max(
        1,
        Math.round((6 * look.partyAmount * look.partyLong) / 10_000),
      ),
    },
    (_, i) => ({
      x: width * between([0.12, 0.88]),
      y: height * between([0.14, 0.5]),
      lean: between([-90, 90]),
      after: i * 0.38 + between([0, 0.2]),
      color: colors[i % colors.length]!,
      rays: Array.from({ length: 46 }, (_ray, n) => ({
        angle: (n / 46) * PI * 2 + between([-0.05, 0.05]),
        // Two rings and some strays between them.
        force:
          (n % 2 ? between([560, 640]) : between([250, 420])) *
          (look.partySize / 100),
      })),
    }),
  );
  return (time) => {
    let alive = false;
    for (const { x, y, lean, after, color, rays } of rockets) {
      const t = time - after;
      if (t > CLIMB + 1.9) continue;
      alive = true;
      if (t < 0) continue;
      ctx.save();
      if (t < CLIMB) {
        const up = 1 - (1 - t / CLIMB) ** 2;
        const from = height + 20;
        ctx.translate(x - lean * (1 - up), from + (y - from) * up);
        ctx.rotate(atan2(y - from, lean));
        ctx.fillStyle = "#fff1c9";
        streak(ctx, 5, 12 * (1 - up) + 2);
        ctx.restore();
        continue;
      }
      const s = t - CLIMB;
      ctx.translate(x, y);
      if (s < 0.12) {
        ctx.globalAlpha = 1 - s / 0.12;
        ctx.fillStyle = "#ffffff";
        ellipse(ctx, 0, 60 + s * 900, 60 + s * 900);
      }
      ctx.globalAlpha = Math.min(1, (1.9 - s) * 0.9);
      rays.forEach(({ angle, force }, n) => {
        const air = (1 - exp(-2.6 * s)) / 2.6;
        const slow = exp(-2.6 * s);
        const [vx, vy] = [
          cos(angle) * force * slow,
          sin(angle) * force * slow + 190 * (1 - slow),
        ];
        ctx.save();
        ctx.translate(
          cos(angle) * force * air,
          sin(angle) * force * air + 95 * s * s,
        );
        ctx.rotate(atan2(vy, vx));
        ctx.fillStyle = n % 3 ? color : "#ffffff";
        // Embers twinkle once the light goes out.
        if (s < 1 || sin(n * 7 + s * 40) > -0.2)
          streak(ctx, 4.5, 2 + hypot(vx, vy) / 55);
        ctx.restore();
      });
      ctx.restore();
    }
    return alive;
  };
}

/** Rings that grow out of the box until they leave the screen. */
function shock(
  { ctx }: Pen,
  look: FullLook,
  scene: Scene,
  colors: readonly string[],
): Frame {
  const rings = Math.max(
    2,
    Math.round((4 * look.partyAmount * look.partyLong) / 10_000),
  );
  const far = hypot(scene.width, scene.height) * 0.62;
  return (time) => {
    let alive = false;
    for (let i = 0; i < rings; i++) {
      const t = (time - i * 0.22) / 1.15;
      if (t > 1) continue;
      alive = true;
      if (t < 0) continue;
      const out = 1 - (1 - t) ** 3;
      const [rx, ry] = [scene.w / 2 + far * out, scene.h / 2 + far * out];
      ctx.save();
      ctx.translate(scene.x, scene.y);
      ctx.strokeStyle = colors[i % colors.length]!;
      for (const [wide, alpha] of [
        [3.2, 0.18],
        [1, 0.95],
      ] as const) {
        ctx.globalAlpha = alpha * (1 - t) ** 1.4;
        ctx.lineWidth = 26 * (1 - t * 0.7) * wide * (look.partySize / 100);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, 7);
        ctx.stroke();
      }
      ctx.restore();
    }
    return alive;
  };
}

/** Lightning from the top of the screen to around the box. */
function bolts(
  { ctx }: Pen,
  look: FullLook,
  scene: Scene,
  colors: readonly string[],
): Frame {
  const strikes = Array.from(
    {
      length: Math.max(
        1,
        Math.round((6 * look.partyAmount * look.partyLong) / 10_000),
      ),
    },
    (_, i) => {
      const foot = scene.x + between([-1, 1]) * Math.max(220, scene.w * 0.8);
      const head = foot + between([-320, 320]);
      const line = (from: Range, to: Range, steps: number, wild: number) =>
        Array.from({ length: steps + 1 }, (_step, n): Range => [
          from[0] +
            ((to[0] - from[0]) * n) / steps +
            (n % steps ? between([-wild, wild]) : 0),
          from[1] + ((to[1] - from[1]) * n) / steps,
        ]);
      const floor = scene.y > scene.height * 0.3 ? scene.y : scene.height * 0.7;
      const trunk = line([head, -20], [foot, floor], 13, 62);
      const branches = [4, 7, 9].map((n) => {
        const start = trunk[n]!;
        return line(
          start,
          [start[0] + between([-260, 260]), start[1] + between([90, 260])],
          5,
          26,
        );
      });
      return {
        after: i * 0.26 + between([0, 0.12]),
        color: colors[i % colors.length]!,
        lines: [trunk, ...branches],
      };
    },
  );
  const LASTS = 0.5;
  return (time) => {
    let alive = false;
    for (const { after, color, lines: shapes } of strikes) {
      const t = time - after;
      if (t > LASTS) continue;
      alive = true;
      // It goes out for an instant before the last flash.
      if (t < 0 || (t > 0.1 && t < 0.16)) continue;
      const light = Math.min(1, (LASTS - t) * 3.4);
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      shapes.forEach((points, i) => {
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        const wide = (i ? 3.5 : 8) * (look.partySize / 100);
        for (const [by, alpha, tint] of [
          [4.5, 0.16, color],
          [2.2, 0.4, color],
          [0.9, 1, "#ffffff"],
        ] as const) {
          ctx.globalAlpha = alpha * light;
          ctx.strokeStyle = tint;
          ctx.lineWidth = wide * by;
          ctx.stroke();
        }
      });
      ctx.restore();
    }
    return alive;
  };
}

const RAINBOW = [
  "#ff5a5a",
  "#ff9f1c",
  "#ffe14d",
  "#3ddc84",
  "#3aa0ff",
  "#b36bff",
  "#ff6ac1",
];

function colorsOf(
  look: FullLook,
  channel: readonly string[],
): readonly string[] {
  switch (look.partyColors) {
    case "auto": {
      const show = SHOWS[look.party as keyof typeof SHOWS] as Show | undefined;
      return show?.colors ?? channel;
    }
    case "look":
      return channel;
    case "rainbow":
      return RAINBOW;
    case "gold":
      return ["#ffd23f", "#ffe9a3", "#f2a900", "#fff6d6"];
    case "white":
      return ["#ffffff", "#f1f1f6", "#dfe3ee"];
  }
}

function pictureOf(text: string): HTMLCanvasElement {
  const canvas = el("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  ctx.font =
    '76px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 48, 52);
  return canvas;
}

export interface Occasion {
  colors: readonly string[];
  /** What rains or bursts when the party is made of emoji. */
  emoji: string;
}

export interface View {
  /** Height of what is seen, in the pixels everything is measured in. */
  tall: number;
  /** Seconds of it that already went by. */
  late: number;
}
const SCREEN: View = { tall: 1080, late: 0 };

/** Plays once across the whole screen and cleans up after itself; returns a way to stop it early. */
export function celebrate(
  stage: HTMLElement,
  look: FullLook,
  box: HTMLElement,
  occasion: Occasion,
  { tall, late }: View = SCREEN,
): () => void {
  const { party } = look;
  if (party === "none" || prefersStillness()) return () => {};
  const canvas = el("canvas", "ov-party");
  const { clientWidth: width, clientHeight: height } = stage;
  canvas.width = width;
  canvas.height = height;
  // Under the box, which still has to be read.
  stage.prepend(canvas);
  const ctx = canvas.getContext("2d")!;
  const unit = height / tall;
  const [w, h] = [box.offsetWidth / unit, box.offsetHeight / unit];
  const scene: Scene = {
    w,
    h,
    x: box.offsetLeft / unit + w / 2,
    y: box.offsetTop / unit + h / 2,
    width: width / unit,
    height: tall,
  };
  const pen = { ctx, emoji: pictureOf(occasion.emoji) };
  const colors = colorsOf(look, occasion.colors);
  const draw =
    party === "fireworks"
      ? fireworks(pen, look, scene, colors)
      : party === "shock"
        ? shock(pen, look, scene, colors)
        : party === "bolts"
          ? bolts(pen, look, scene, colors)
          : flight(pen, look, scene, colors);
  const start = performance.now() - late * 1000;
  let frame = requestAnimationFrame(function step(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.scale(unit, unit);
    if (draw((now - start) / 1000)) frame = requestAnimationFrame(step);
    else canvas.remove();
  });
  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}
