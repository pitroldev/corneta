/** How boxes come in, go away and move while they are up, as keyframes. */
import type { FullLook } from "./options";

export interface Move {
  frames: Keyframe[];
  ms: number;
  easing?: string;
}

export interface Pose {
  /** The box's own transform, so a tilted box stays tilted while it moves. */
  rest: string;
  /** 1 for the usual distance. */
  k: number;
  /** Which edge of the screen is nearer: -1 for the left one, 0 for neither. */
  side: -1 | 0 | 1;
}
type Moving = (pose: Pose) => Move;

const SPRING = "cubic-bezier(.18,.9,.28,1.2)";
const SMOOTH = "cubic-bezier(.2,.8,.2,1)";
const HIDDEN = { opacity: 0 };
const SEEN = { opacity: 1 };

const y = (em: number) => `translateY(${em.toFixed(3)}em)`;
const x = (em: number) => `translateX(${em.toFixed(3)}em)`;
const turn = (deg: number) => `rotate(${deg.toFixed(2)}deg)`;
const grow = (by: number, k = 1) =>
  `scale(${Math.max(0, 1 + (by - 1) * k).toFixed(3)})`;
const squash = (sx: number, sy: number, k: number) =>
  `scale(${Math.max(0.02, 1 + (sx - 1) * k).toFixed(3)},${Math.max(0.02, 1 + (sy - 1) * k).toFixed(3)})`;

/** Leaves shadows, tails and tall emotes outside the box uncut. */
const OPEN = "inset(-3em -3em -3em -3em)";
const stepped = (frames: Keyframe[]) =>
  frames.map((frame) => ({ ...frame, easing: "steps(1,end)" }));
/** From beyond the side of the screen where the box is, or from below when it is in the middle. */
const outside = ({ side }: Pose, by = 130) =>
  side ? `translateX(${side * by}%)` : `translateY(${by * 1.6}%)`;

export const ENTER: Record<Exclude<FullLook["enter"], "none">, Moving> = {
  fade: () => ({ frames: [HIDDEN, {}], ms: 260 }),
  rise: ({ rest, k }) => ({
    frames: [{ ...HIDDEN, transform: `${y(0.5 * k)} ${rest}` }, {}],
    ms: 280,
    easing: SPRING,
  }),
  drop: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${y(-1.4 * k)} ${rest}` },
      { ...SEEN, transform: `${y(0.18 * k)} ${rest}`, offset: 0.65 },
      {},
    ],
    ms: 420,
    easing: "ease-out",
  }),
  left: ({ rest, k }) => ({
    frames: [{ ...HIDDEN, transform: `${x(-3 * k)} ${rest}` }, {}],
    ms: 360,
    easing: SPRING,
  }),
  right: ({ rest, k }) => ({
    frames: [{ ...HIDDEN, transform: `${x(3 * k)} ${rest}` }, {}],
    ms: 360,
    easing: SPRING,
  }),
  side: (pose) => ({
    frames: [{ transform: `${outside(pose)} ${pose.rest}` }, {}],
    ms: 460,
    easing: "cubic-bezier(.16,.9,.3,1.04)",
  }),
  zoom: ({ rest, k }) => ({
    frames: [{ ...HIDDEN, transform: `${rest} ${grow(0.6, k)}` }, {}],
    ms: 260,
    easing: SMOOTH,
  }),
  slam: ({ rest, k }) => ({
    frames: [
      {
        ...HIDDEN,
        transform: `${rest} ${grow(2.8, k)}`,
        easing: "cubic-bezier(.7,0,.9,.4)",
      },
      { ...SEEN, transform: `${rest} ${squash(1.08, 0.88, k)}`, offset: 0.5 },
      { transform: `${rest} ${squash(0.97, 1.05, k)}`, offset: 0.7 },
      {},
    ],
    ms: 460,
  }),
  pop: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${rest} ${grow(0.3, k)}` },
      { ...SEEN, transform: `${rest} ${grow(1.14, k)}`, offset: 0.55 },
      { transform: `${rest} ${grow(0.95, k)}`, offset: 0.78 },
      {},
    ],
    ms: 480,
  }),
  bounce: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${y(-7 * k)} ${rest}`, easing: "ease-in" },
      { ...SEEN, transform: rest, offset: 0.34, easing: "ease-out" },
      { transform: `${y(-1.9 * k)} ${rest}`, offset: 0.52, easing: "ease-in" },
      { transform: rest, offset: 0.7, easing: "ease-out" },
      { transform: `${y(-0.6 * k)} ${rest}`, offset: 0.82, easing: "ease-in" },
      { transform: rest, offset: 0.93 },
      {},
    ],
    ms: 900,
  }),
  jelly: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${rest} ${grow(0.4)}` },
      { ...SEEN, transform: `${rest} ${squash(1.25, 0.72, k)}`, offset: 0.28 },
      { transform: `${rest} ${squash(0.82, 1.2, k)}`, offset: 0.45 },
      { transform: `${rest} ${squash(1.12, 0.9, k)}`, offset: 0.62 },
      { transform: `${rest} ${squash(0.96, 1.05, k)}`, offset: 0.8 },
      {},
    ],
    ms: 760,
  }),
  stretch: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${rest} scaleX(.05)` },
      {
        ...SEEN,
        transform: `${rest} scaleX(${(1 + 0.05 * k).toFixed(3)})`,
        offset: 0.7,
      },
      {},
    ],
    ms: 380,
    easing: "ease-out",
  }),
  unfold: ({ rest }) => ({
    frames: [
      {
        ...HIDDEN,
        transform: `${rest} perspective(30em) rotateX(-92deg)`,
        transformOrigin: "50% 0",
      },
      {
        ...SEEN,
        transform: `${rest} perspective(30em) rotateX(16deg)`,
        transformOrigin: "50% 0",
        offset: 0.65,
      },
      {
        transform: `${rest} perspective(30em) rotateX(0)`,
        transformOrigin: "50% 0",
      },
    ],
    ms: 560,
    easing: "ease-out",
  }),
  curtain: () => ({
    frames: [{ clipPath: "inset(-3em 50% -3em 50%)" }, { clipPath: OPEN }],
    ms: 460,
    easing: "cubic-bezier(.6,0,.2,1)",
  }),
  iris: () => ({
    frames: [
      { clipPath: "circle(0% at 50% 50%)" },
      { clipPath: "circle(125% at 50% 50%)" },
    ],
    ms: 520,
    easing: "cubic-bezier(.5,0,.3,1)",
  }),
  wipe: () => ({
    frames: [{ clipPath: "inset(-3em 100% -3em -3em)" }, { clipPath: OPEN }],
    ms: 460,
    easing: "cubic-bezier(.6,0,.2,1)",
  }),
  tv: ({ rest }) => ({
    frames: [
      {
        ...HIDDEN,
        transform: `${rest} scale(.02,.03)`,
        filter: "brightness(5)",
      },
      {
        ...SEEN,
        transform: `${rest} scale(1.04,.03)`,
        filter: "brightness(5)",
        offset: 0.4,
      },
      {
        transform: `${rest} scale(1,1.05)`,
        filter: "brightness(1.7)",
        offset: 0.75,
      },
      { filter: "brightness(1)" },
    ],
    ms: 480,
    easing: "ease-out",
  }),
  flip: ({ rest }) => ({
    frames: [
      { ...HIDDEN, transform: `${rest} perspective(30em) rotateX(-88deg)` },
      { ...SEEN, transform: `${rest} perspective(30em) rotateX(0)` },
    ],
    ms: 440,
    easing: SPRING,
  }),
  door: ({ rest, side }) => {
    const transformOrigin = side > 0 ? "100% 50%" : "0 50%";
    const open = (deg: number) =>
      `${rest} perspective(40em) rotateY(${(side > 0 ? -1 : 1) * deg}deg)`;
    return {
      frames: [
        { ...HIDDEN, transform: open(96), transformOrigin },
        { ...SEEN, transform: open(-10), transformOrigin, offset: 0.7 },
        { transform: open(0), transformOrigin },
      ],
      ms: 560,
      easing: "ease-out",
    };
  },
  swing: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${x(-k)} ${rest} ${turn(-13 * k)}` },
      { ...SEEN, transform: `${rest} ${turn(6 * k)}`, offset: 0.4 },
      { transform: `${rest} ${turn(-3 * k)}`, offset: 0.7 },
      {},
    ],
    ms: 560,
    easing: "ease-out",
  }),
  hang: ({ rest, k }) => {
    const transformOrigin = "50% -.8em";
    return {
      frames: [
        { ...HIDDEN, transform: `${rest} ${turn(-28 * k)}`, transformOrigin },
        {
          ...SEEN,
          transform: `${rest} ${turn(17 * k)}`,
          transformOrigin,
          offset: 0.28,
        },
        { transform: `${rest} ${turn(-10 * k)}`, transformOrigin, offset: 0.5 },
        { transform: `${rest} ${turn(5 * k)}`, transformOrigin, offset: 0.7 },
        { transform: `${rest} ${turn(-2 * k)}`, transformOrigin, offset: 0.86 },
        { transform: rest, transformOrigin },
      ],
      ms: 1150,
      easing: "ease-in-out",
    };
  },
  roll: ({ rest, k, side }) => {
    const from = side > 0 ? 1 : -1;
    return {
      frames: [
        {
          ...HIDDEN,
          transform: `${x(from * 9 * k)} ${rest} ${turn(from * 360)}`,
        },
        { ...SEEN, offset: 0.4 },
        // Said in full on both ends, or a whole turn would count as no turn at all.
        { transform: `${x(0)} ${rest} ${turn(0)}` },
      ],
      ms: 620,
      easing: SMOOTH,
    };
  },
  spin: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${rest} ${turn(-540 * k)} scale(.1)` },
      { ...SEEN, offset: 0.5 },
      { transform: `${rest} ${turn(0)} scale(1)` },
    ],
    ms: 640,
    easing: SMOOTH,
  }),
  dash: ({ rest, k, side }) => {
    const from = side > 0 ? 1 : -1;
    return {
      frames: [
        {
          ...HIDDEN,
          transform: `${x(from * 14 * k)} ${rest} skewX(${from * -34}deg)`,
        },
        {
          ...SEEN,
          transform: `${x(from * -0.7 * k)} ${rest} skewX(${from * 16}deg)`,
          offset: 0.55,
        },
        {
          transform: `${x(from * 0.2 * k)} ${rest} skewX(${from * -5}deg)`,
          offset: 0.78,
        },
        {},
      ],
      ms: 480,
      easing: "ease-out",
    };
  },
  rocket: ({ rest, k }) => ({
    frames: [
      { ...HIDDEN, transform: `${y(16 * k)} ${rest} scale(.86,1.5)` },
      {
        ...SEEN,
        transform: `${y(-1.1 * k)} ${rest} scale(.96,1.08)`,
        offset: 0.6,
      },
      { transform: `${y(0.25 * k)} ${rest} scale(1.03,.95)`, offset: 0.8 },
      {},
    ],
    ms: 620,
    easing: "ease-out",
  }),
  boomerang: ({ rest, k, side }) => {
    const from = side > 0 ? 1 : -1;
    return {
      frames: [
        {
          ...HIDDEN,
          transform: `${x(from * 15 * k)} ${y(-3 * k)} ${rest} ${turn(from * 260)} scale(.4)`,
        },
        {
          ...SEEN,
          transform: `${x(from * -2.4 * k)} ${y(0.6 * k)} ${rest} ${turn(from * -14)} scale(1.06)`,
          offset: 0.62,
        },
        {},
      ],
      ms: 820,
      easing: "cubic-bezier(.3,.7,.3,1)",
    };
  },
  float: ({ rest, k }) => ({
    frames: [
      {
        ...HIDDEN,
        transform: `${x(2.2 * k)} ${y(-5 * k)} ${rest} ${turn(10 * k)}`,
      },
      {
        ...SEEN,
        transform: `${x(-1.6 * k)} ${y(-3.1 * k)} ${rest} ${turn(-8 * k)}`,
        offset: 0.34,
      },
      {
        transform: `${x(0.9 * k)} ${y(-1.3 * k)} ${rest} ${turn(5 * k)}`,
        offset: 0.67,
      },
      {},
    ],
    ms: 1250,
    easing: "ease-in-out",
  }),
  steps: ({ rest, k }) => ({
    frames: [{ ...HIDDEN, transform: `${y(2.4 * k)} ${rest}` }, {}],
    ms: 420,
    easing: "steps(5,end)",
  }),
  blur: ({ rest, k }) => ({
    frames: [
      {
        ...HIDDEN,
        filter: `blur(${(0.7 * k).toFixed(2)}em)`,
        transform: `${rest} ${grow(1.12, k)}`,
      },
      { filter: "blur(0)" },
    ],
    ms: 460,
    easing: "ease-out",
  }),
  flicker: () => ({
    frames: stepped([
      HIDDEN,
      { opacity: 1, offset: 0.12 },
      { opacity: 0.15, offset: 0.2 },
      { opacity: 0.9, offset: 0.34 },
      { opacity: 0.1, offset: 0.42 },
      { opacity: 0.2, offset: 0.55 },
      { opacity: 1, offset: 0.62 },
      { opacity: 0.35, offset: 0.76 },
      { opacity: 1, offset: 0.82 },
      {},
    ]),
    ms: 760,
  }),
  glitch: ({ rest, k }) => ({
    frames: stepped([
      { ...HIDDEN, transform: `${x(-0.7 * k)} ${rest} skewX(30deg)` },
      { ...SEEN, transform: `${x(0.4 * k)} ${rest} skewX(-18deg)` },
      { opacity: 0.4, transform: `${x(-0.25 * k)} ${rest} skewX(9deg)` },
      { ...SEEN, transform: `${x(0.12 * k)} ${rest} skewX(-4deg)` },
      {},
    ]),
    ms: 340,
  }),
};

export const LEAVE: Record<Exclude<FullLook["leave"], "back">, Moving> = {
  none: () => ({ frames: [{}, HIDDEN], ms: 1 }),
  fade: () => ({ frames: [{}, HIDDEN], ms: 500, easing: "ease" }),
  left: ({ rest, k }) => ({
    frames: [{}, { ...HIDDEN, transform: `${x(-3 * k)} ${rest}` }],
    ms: 360,
    easing: "ease-in",
  }),
  right: ({ rest, k }) => ({
    frames: [{}, { ...HIDDEN, transform: `${x(3 * k)} ${rest}` }],
    ms: 360,
    easing: "ease-in",
  }),
  side: (pose) => ({
    frames: [
      {},
      { opacity: 1, offset: 0.98 },
      { ...HIDDEN, transform: `${outside(pose)} ${pose.rest}` },
    ],
    ms: 420,
    easing: "cubic-bezier(.6,0,.9,.5)",
  }),
  rise: ({ rest, k }) => ({
    frames: [{}, { ...HIDDEN, transform: `${y(-2 * k)} ${rest}` }],
    ms: 360,
    easing: "ease-in",
  }),
  fall: ({ rest, k }) => ({
    frames: [
      {},
      { ...HIDDEN, transform: `${y(3 * k)} ${rest} ${turn(5 * k)}` },
    ],
    ms: 420,
    easing: "ease-in",
  }),
  shrink: ({ rest, k }) => ({
    frames: [{}, { ...HIDDEN, transform: `${rest} ${grow(0.4, k)}` }],
    ms: 300,
    easing: "ease-in",
  }),
  zoom: ({ rest, k }) => ({
    frames: [{}, { ...HIDDEN, transform: `${rest} ${grow(1.9, k)}` }],
    ms: 320,
    easing: "ease-in",
  }),
  pop: ({ rest, k }) => ({
    frames: [
      {},
      { opacity: 1, transform: `${rest} ${grow(1.14, k)}`, offset: 0.45 },
      { ...HIDDEN, transform: `${rest} scale(0)` },
    ],
    ms: 380,
    easing: "ease-in-out",
  }),
  fold: ({ rest }) => ({
    frames: [
      {
        transform: `${rest} perspective(30em) rotateX(0)`,
        transformOrigin: "50% 0",
      },
      {
        ...HIDDEN,
        transform: `${rest} perspective(30em) rotateX(-92deg)`,
        transformOrigin: "50% 0",
      },
    ],
    ms: 360,
    easing: "ease-in",
  }),
  close: () => ({
    frames: [
      { clipPath: OPEN },
      { clipPath: "inset(-3em 50% -3em 50%)", opacity: 1, offset: 0.99 },
      { clipPath: "inset(-3em 50% -3em 50%)", opacity: 0 },
    ],
    ms: 400,
    easing: "cubic-bezier(.6,0,.2,1)",
  }),
  iris: () => ({
    frames: [
      { clipPath: "circle(125% at 50% 50%)" },
      { clipPath: "circle(0% at 50% 50%)" },
    ],
    ms: 460,
    easing: "cubic-bezier(.5,0,.3,1)",
  }),
  tv: ({ rest }) => ({
    frames: [
      { filter: "brightness(1)" },
      {
        opacity: 1,
        transform: `${rest} scale(1.03,.03)`,
        filter: "brightness(5)",
        offset: 0.5,
      },
      {
        ...HIDDEN,
        transform: `${rest} scale(0,.02)`,
        filter: "brightness(5)",
      },
    ],
    ms: 380,
    easing: "ease-in",
  }),
  flip: ({ rest }) => ({
    frames: [
      {},
      { ...HIDDEN, transform: `${rest} perspective(30em) rotateX(88deg)` },
    ],
    ms: 340,
    easing: "ease-in",
  }),
  door: ({ rest, side }) => {
    const transformOrigin = side > 0 ? "100% 50%" : "0 50%";
    return {
      frames: [
        { transform: `${rest} perspective(40em) rotateY(0)`, transformOrigin },
        {
          ...HIDDEN,
          transform: `${rest} perspective(40em) rotateY(${side > 0 ? -96 : 96}deg)`,
          transformOrigin,
        },
      ],
      ms: 400,
      easing: "ease-in",
    };
  },
  roll: ({ rest, k, side }) => {
    const to = side < 0 ? -1 : 1;
    return {
      frames: [
        { transform: `${x(0)} ${rest} ${turn(0)}` },
        { opacity: 1, offset: 0.5 },
        { ...HIDDEN, transform: `${x(to * 9 * k)} ${rest} ${turn(to * 360)}` },
      ],
      ms: 560,
      easing: "ease-in",
    };
  },
  spin: ({ rest, k }) => ({
    frames: [
      { transform: `${rest} ${turn(0)} scale(1)` },
      { ...HIDDEN, transform: `${rest} ${turn(540 * k)} scale(.05)` },
    ],
    ms: 520,
    easing: "ease-in",
  }),
  dash: ({ rest, k, side }) => {
    const to = side < 0 ? -1 : 1;
    return {
      frames: [
        {},
        {
          opacity: 1,
          transform: `${x(to * -0.8 * k)} ${rest} skewX(${to * 10}deg)`,
          offset: 0.4,
        },
        {
          ...HIDDEN,
          transform: `${x(to * 16 * k)} ${rest} skewX(${to * -34}deg)`,
        },
      ],
      ms: 440,
      easing: "ease-in",
    };
  },
  tip: ({ rest, k }) => {
    const transformOrigin = "0 100%";
    return {
      frames: [
        { transform: rest, transformOrigin },
        { transform: `${rest} ${turn(8)}`, transformOrigin, offset: 0.35 },
        {
          opacity: 1,
          transform: `${rest} ${turn(6)}`,
          transformOrigin,
          offset: 0.5,
        },
        {
          ...HIDDEN,
          transform: `${y(4 * k)} ${rest} ${turn(74)}`,
          transformOrigin,
        },
      ],
      ms: 720,
      easing: "ease-in",
    };
  },
  blur: ({ rest, k }) => ({
    frames: [
      { filter: "blur(0)" },
      {
        ...HIDDEN,
        filter: `blur(${(0.7 * k).toFixed(2)}em)`,
        transform: `${rest} ${grow(1.1, k)}`,
      },
    ],
    ms: 420,
    easing: "ease-in",
  }),
  glitch: ({ rest, k }) => ({
    frames: stepped([
      {},
      { opacity: 1, transform: `${x(0.3 * k)} ${rest} skewX(-12deg)` },
      { opacity: 0.5, transform: `${x(-0.5 * k)} ${rest} skewX(20deg)` },
      { opacity: 1, transform: `${x(0.8 * k)} ${rest} skewX(-30deg)` },
      { opacity: 0.2, transform: `${x(-0.3 * k)} ${rest} skewX(8deg)` },
      HIDDEN,
    ]),
    ms: 360,
  }),
};

/** Loops that add to wherever the box is, so they need no resting place. */
export const IDLE: Record<
  Exclude<FullLook["idle"], "none">,
  (k: number) => Move
> = {
  float: (k) => ({
    frames: [
      { transform: y(0) },
      { transform: y(-0.26 * k) },
      { transform: y(0) },
    ],
    ms: 3200,
    easing: "ease-in-out",
  }),
  drift: (k) => ({
    frames: [
      [0, 0],
      [0.22, -0.16],
      [0, -0.28],
      [-0.22, -0.12],
      [0, 0],
    ].map(([dx, dy]) => ({
      transform: `${x(dx! * k)} ${y(dy! * k)}`,
      easing: "ease-in-out",
    })),
    ms: 7000,
  }),
  breathe: (k) => ({
    frames: [
      { transform: grow(1) },
      { transform: grow(1.035, k) },
      { transform: grow(1) },
    ],
    ms: 3600,
    easing: "ease-in-out",
  }),
  heart: (k) => ({
    frames: [
      { transform: grow(1) },
      { transform: grow(1.06, k), offset: 0.12 },
      { transform: grow(1), offset: 0.26 },
      { transform: grow(1.045, k), offset: 0.38 },
      { transform: grow(1), offset: 0.55 },
      { transform: grow(1) },
    ],
    ms: 1300,
    easing: "ease-in-out",
  }),
  sway: (k) => ({
    frames: [
      { transform: turn(-1.1 * k) },
      { transform: turn(1.1 * k) },
      { transform: turn(-1.1 * k) },
    ],
    ms: 4200,
    easing: "ease-in-out",
  }),
  rock: (k) => ({
    frames: [
      { transform: `${x(-0.16 * k)} ${turn(-1.6 * k)}` },
      { transform: `${x(0.16 * k)} ${turn(1.6 * k)}` },
      { transform: `${x(-0.16 * k)} ${turn(-1.6 * k)}` },
    ],
    ms: 1500,
    easing: "cubic-bezier(.45,0,.55,1)",
  }),
  hop: (k) => ({
    frames: [
      { transform: y(0), easing: "ease-out" },
      { transform: y(-0.42 * k), offset: 0.12, easing: "ease-in" },
      { transform: y(0), offset: 0.24, easing: "ease-out" },
      { transform: y(-0.16 * k), offset: 0.32, easing: "ease-in" },
      { transform: y(0), offset: 0.4 },
      { transform: y(0) },
    ],
    ms: 2400,
  }),
  jelly: (k) => ({
    frames: [
      { transform: squash(1, 1, k) },
      { transform: squash(1.035, 0.95, k), offset: 0.12 },
      { transform: squash(0.975, 1.04, k), offset: 0.26 },
      { transform: squash(1.015, 0.98, k), offset: 0.4 },
      { transform: squash(1, 1, k), offset: 0.55 },
      { transform: squash(1, 1, k) },
    ],
    ms: 2200,
    easing: "ease-in-out",
  }),
  shake: (k) => ({
    frames: [
      [0, 0],
      [-0.1, 0.04],
      [0.1, -0.05],
      [-0.07, -0.04],
      [0.08, 0.05],
      [0, 0],
    ].map(([dx, dy]) => ({ transform: `${x(dx! * k)} ${y(dy! * k)}` })),
    ms: 340,
    easing: "linear",
  }),
  ring: (k) => ({
    frames: [
      [0, 0],
      [2.4, 0.05],
      [-2.4, 0.13],
      [1.8, 0.21],
      [-1.4, 0.29],
      [0.7, 0.37],
      [0, 0.45],
      [0, 1],
    ].map(([deg, offset]) => ({
      transform: turn(deg! * k),
      offset,
      easing: "ease-in-out",
    })),
    ms: 2600,
  }),
  blink: (k) => ({
    frames: [{}, { opacity: Math.max(0, 1 - 0.55 * k) }, {}],
    ms: 1800,
    easing: "ease-in-out",
  }),
};
