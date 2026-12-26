/** The easing names of jQuery UI, which themes use without bringing it along. */
type Ease = (at: number) => number;

const power =
  (by: number): Ease =>
  (at) =>
    at ** by;

/** Where each hop of a ball ends, where its top is and how high the next one goes. */
const HOPS = [
  [1, 0, 0],
  [2, 1.5, 0.75],
  [2.5, 2.25, 0.9375],
  [2.75, 2.625, 0.984375],
] as const;
const land: Ease = (at) => {
  const [, top, height] = HOPS.find(([end]) => at * 2.75 <= end) ?? HOPS[3];
  return 7.5625 * (at - top / 2.75) ** 2 + height;
};

/** How each family starts; ending is the same thing backwards. */
const STARTS: Record<string, Ease> = {
  Quad: power(2),
  Cubic: power(3),
  Quart: power(4),
  Quint: power(5),
  Sine: (at) => 1 - Math.cos((at * Math.PI) / 2),
  Expo: (at) => (at === 0 ? 0 : 2 ** (10 * at - 10)),
  Circ: (at) => 1 - Math.sqrt(1 - at * at),
  Back: (at) => at * at * (2.70158 * at - 1.70158),
  Elastic: (at) =>
    at === 0 || at === 1
      ? at
      : -(2 ** (10 * at - 10)) *
        Math.sin(((at * 10 - 10.75) * 2 * Math.PI) / 3),
  Bounce: (at) => 1 - land(1 - at),
};

export const EASINGS: Record<string, Ease> = Object.fromEntries(
  Object.entries(STARTS).flatMap(([name, start]) => [
    [`easeIn${name}`, start],
    [`easeOut${name}`, (at: number) => 1 - start(1 - at)],
    [
      `easeInOut${name}`,
      (at: number) =>
        at < 0.5 ? start(at * 2) / 2 : 1 - start((1 - at) * 2) / 2,
    ],
  ]),
);
