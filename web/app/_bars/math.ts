export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const settle = (t: number) => 1 - (1 - t) ** 4;

/** Small deterministic generator, so generated scenery is the same on every visit. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
