import { describe, expect, it } from "vitest";
import {
  audienceCurve,
  audienceScale,
  clockAt,
  curveShape,
  levelAt,
  placeOf,
  readingNear,
  sparkShape,
} from "./audienceCurve";
import { MAX_POINTS } from "./chartPath";

const START = Date.UTC(2026, 11, 27, 1);
const STEP = 30_000;

const readings = (
  totals: (number | null)[],
  from = START,
  step = STEP,
): { t: number; total: number | null }[] =>
  totals.map((total, i) => ({ t: from + i * step, total }));

const curveOf = (
  samples: { t: number; total: number | null }[],
  jumps: { t: number; delta: number }[] = [],
  endedAt = samples[samples.length - 1].t,
) => audienceCurve({ startedAt: START, endedAt, samples, jumps });

const moves = (path: string) => path.match(/M/g)?.length ?? 0;

describe("audience scale", () => {
  it("starts at zero and draws round lines under the peak", () => {
    expect(audienceScale(623).ticks).toEqual([0, 200, 400, 600]);
    expect(audienceScale(37).ticks).toEqual([0, 10, 20, 30]);
    expect(audienceScale(12_345).ticks).toEqual([0, 5000, 10000]);
    expect(audienceScale(623).top).toBeGreaterThan(623);
  });

  it("counts whole people on a small channel", () => {
    expect(audienceScale(0).ticks).toEqual([0, 1]);
    expect(audienceScale(1).ticks).toEqual([0, 1]);
    expect(audienceScale(3).ticks).toEqual([0, 1, 2, 3]);
  });

  it("never draws more than five lines", () => {
    for (let peak = 1; peak < 3_000; peak++)
      expect(audienceScale(peak).ticks.length).toBeLessThanOrEqual(5);
  });
});

describe("audience curve", () => {
  it("places every reading by its time in the live", () => {
    const curve = curveOf(
      readings([10, 20, 40], START + STEP),
      [],
      START + 5 * STEP,
    );
    expect(curve.span).toBe(5 * STEP);
    expect(curve.at).toEqual([STEP, 2 * STEP, 3 * STEP]);
    expect(curve.peak).toBe(40);
    expect(curve.peakAt).toBe(3 * STEP);
    const { line, area } = curveShape({ ...curve, top: 40 }, 100, 100);
    expect(line).toBe("M20.0 75.0L40.0 50.0L60.0 0.0");
    expect(area).toBe("M20.0 100.0L20.0 75.0L40.0 50.0L60.0 0.0L60.0 100.0Z");
  });

  it("tells when the peak came for the first time", () => {
    expect(curveOf(readings([null, 40, 10, 40])).peakAt).toBe(STEP);
    expect(curveOf(readings([null, null])).peakAt).toBe(0);
    expect(curveOf([], [], START + STEP).peakAt).toBe(0);
  });

  it("keeps a missing count as a hole, never as zero", () => {
    const curve = curveOf(readings([50, 60, null, null, 70, 80]));
    expect(curve.gaps).toEqual([{ from: STEP, to: 4 * STEP }]);
    expect(curveShape({ ...curve, top: 100 }, 100, 100).line).toBe(
      "M0.0 50.0L20.0 40.0M80.0 30.0L100.0 20.0",
    );
  });

  it("sees a hole where nothing was written at all", () => {
    const curve = curveOf([
      ...readings([50, 60, 70]),
      ...readings([80, 90], START + 20 * 60_000),
    ]);
    expect(curve.gaps).toEqual([{ from: 2 * STEP, to: 20 * 60_000 }]);
    expect(moves(curveShape(curve, 100, 100).line)).toBe(2);
    expect(readingNear(curve, 10 * 60_000)).toBe(-1);
    expect(curve.values[curve.measured[readingNear(curve, 61_000)]]).toBe(70);
  });

  it("does not take a slow answer for a hole", () => {
    const slow = [0, 30, 75, 105, 160].map((sec) => ({
      t: START + sec * 1000,
      total: 5,
    }));
    expect(curveOf(slow).gaps).toEqual([]);
  });

  it("tells of a live that started or ended without being counted", () => {
    const end = START + 60 * 60_000;
    const middle = readings([5, 6, 7], START + 10 * 60_000);
    expect(curveOf(middle, [], end).gaps).toEqual([
      { from: 0, to: 10 * 60_000 },
      { from: 10 * 60_000 + 2 * STEP, to: 60 * 60_000 },
    ]);
    expect(curveOf(readings([5, 6], START + STEP)).gaps).toEqual([]);
  });

  it("leaves out a hole nobody would see", () => {
    const totals: (number | null)[] = Array.from({ length: 400 }, () => 9);
    totals[200] = null;
    const curve = curveOf(readings(totals));
    expect(moves(curveShape(curve, 100, 100).line)).toBe(2);
    expect(curve.gaps).toEqual([]);
  });

  it("draws a point for a reading alone", () => {
    const one = curveOf(readings([45]));
    expect(one.measured).toEqual([0]);
    expect(curveShape(one, 100, 100).line).toMatch(/^M0\.0 [\d.]+h\.1$/);
    const island = curveOf(readings([10, null, 45, null, 20]));
    expect(curveShape(island, 100, 100).line.match(/h\.1/g)).toHaveLength(3);
  });

  it("has nothing measured when no platform told the count", () => {
    expect(curveOf(readings([null, null])).measured).toEqual([]);
    expect(
      audienceCurve({ startedAt: START, endedAt: START, samples: [] }),
    ).toMatchObject({ measured: [], span: 1, gaps: [] });
  });

  it("keeps the peak of a twelve-hour live without drawing every reading", () => {
    const totals = Array.from({ length: 1440 }, (_, i) => 100 + (i % 7));
    totals[1001] = 900;
    const curve = curveOf(readings(totals));
    const { line } = curveShape(curve, 1000, 100);
    expect(line.match(/[ML]/g)!.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(line).toContain(
      `${((1001 / 1439) * 1000).toFixed(1)} ${(100 - (900 / curve.top) * 100).toFixed(1)}`,
    );
  });

  it("finds an instant on the chart and back", () => {
    const curve = curveOf(readings([10, 20, 30, 40]));
    expect(placeOf(curve, START + 45_000)).toBe(45_000);
    expect(clockAt(curve, 45_000)).toBe(START + 45_000);
    expect(placeOf(curve, START - 60_000)).toBe(0);
    expect(placeOf(curve, START + 60 * 60_000)).toBe(curve.span);
  });
});

describe("height of the line", () => {
  const curve = curveOf(readings([10, 20, null, 60, 80]));

  it("follows the line between two readings", () => {
    expect(levelAt(curve, 0)).toBe(10);
    expect(levelAt(curve, STEP / 2)).toBe(15);
    expect(levelAt(curve, 3 * STEP + 0.75 * STEP)).toBe(75);
  });

  it("does not slope across a hole or past the ends", () => {
    expect(levelAt(curve, STEP + 5_000)).toBe(20);
    expect(levelAt(curve, 3 * STEP - 5_000)).toBe(60);
    expect(levelAt(curve, 4 * STEP + 10_000)).toBe(80);
  });

  it("knows nothing far from every reading", () => {
    const parted = curveOf([
      ...readings([50, 60]),
      ...readings([80, 90], START + 20 * 60_000),
    ]);
    expect(levelAt(parted, 10 * 60_000)).toBeNull();
    expect(levelAt(curveOf(readings([null])), 0)).toBeNull();
  });
});

describe("a computer clock corrected during the live", () => {
  const before = readings([10, 20, 30, 40]);

  it("does not open a hole when it jumps ahead", () => {
    const later = START + 4 * STEP + 3_600_000;
    const curve = curveOf(
      [...before, ...readings([50, 60], later)],
      [{ t: later - 1_000, delta: 3_600_000 }],
    );
    expect(curve.gaps).toEqual([]);
    expect(curve.span).toBe(5 * STEP);
    expect(placeOf(curve, later)).toBe(4 * STEP);
  });

  it("keeps going forward when it is set back", () => {
    const earlier = START - 3_600_000;
    const curve = curveOf(
      [...before, ...readings([50, 60], earlier)],
      [{ t: earlier - 1_000, delta: -3_600_000 }],
    );
    expect(curve.at).toEqual([0, 1, 2, 3, 4, 5].map((n) => n * STEP));
    expect(placeOf(curve, earlier + STEP)).toBe(5 * STEP);
    expect(clockAt(curve, 5 * STEP)).toBe(earlier + STEP);
  });
});

describe("the curve in the size of a word", () => {
  it("fills its box from zero to its own peak", () => {
    expect(sparkShape([0, 50, 100], 96, 26)!.line).toBe(
      "M0.0 26.0L48.0 13.0L96.0 0.0",
    );
  });

  it("breaks at the holes and gives up on a single reading", () => {
    expect(moves(sparkShape([10, 20, null, 30, 40], 96, 26)!.line)).toBe(2);
    expect(sparkShape([10, null], 96, 26)).toBeNull();
    expect(sparkShape(undefined, 96, 26)).toBeNull();
    expect(sparkShape([0, 0, 0], 96, 26)!.line).toBe(
      "M0.0 26.0L48.0 26.0L96.0 26.0",
    );
  });
});
