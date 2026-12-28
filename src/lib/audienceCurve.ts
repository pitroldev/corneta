import { downsampleSeries } from "./chartPath";
import type { ClockJump } from "./replay";

/** The audience along a live: placed by time, with every hole in the readings kept as a hole. */
export interface AudienceCurve {
  /** Readings in order; null where the count was missing. */
  values: (number | null)[];
  /** Milliseconds of live at each reading. */
  at: number[];
  /** Wall clock of each reading. */
  clock: number[];
  /** Milliseconds of live in all. */
  span: number;
  /** Farther than this from a reading, nothing is known. */
  reach: number;
  top: number;
  ticks: number[];
  peak: number;
  /** Milliseconds of live when it first got there. */
  peakAt: number;
  /** Positions of the readings that have a number. */
  measured: number[];
  /** Stretches without a number that are wide enough to be seen, in milliseconds of live. */
  gaps: { from: number; to: number }[];
}

/** Counters are read every 30 seconds; a slow answer is not a hole. */
const HOLE_MS = 120_000;
/** Share of the live a hole has to take to be worth telling. */
const SEEN = 0.02;

function middle(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1] ?? 0;
}

/** At most five round lines, from zero to just under the peak. */
export function audienceScale(peak: number): { top: number; ticks: number[] } {
  const most = Math.max(1, peak);
  let step = 0;
  for (let power = 1; !step; power *= 10)
    step = ([1, 2, 5].find((n) => most / (n * power) <= 4) ?? 0) * power;
  return {
    top: most * 1.12,
    ticks: Array.from(
      { length: Math.floor(most / step) + 1 },
      (_, index) => index * step,
    ),
  };
}

export function audienceCurve({
  startedAt,
  endedAt,
  samples,
  jumps = [],
}: {
  startedAt: number;
  endedAt: number;
  samples: readonly { t: number; total: number | null }[];
  jumps?: readonly ClockJump[];
}): AudienceCurve {
  const steps = samples.slice(1).map((sample, i) => sample.t - samples[i].t);
  const usual = middle(steps.filter((step) => step > 0));
  const reach = Math.max(HOLE_MS, usual * 4) / 2;
  // The computer's clock can be corrected in the middle of a live.
  const elapsed = (from: number, to: number) => {
    const skipped = jumps.reduce(
      (sum, jump) =>
        jump.delta > 0 && jump.t > from && jump.t <= to
          ? sum + jump.delta
          : sum,
      0,
    );
    return to - from - skipped < 0 ? usual : to - from - skipped;
  };

  const values: (number | null)[] = [];
  const at: number[] = [];
  const clock: number[] = [];
  let place = 0;
  let last = startedAt;
  samples.forEach((sample, index) => {
    const step = index ? elapsed(last, sample.t) : Math.max(0, sample.t - last);
    if (index && step > reach * 2) {
      values.push(null);
      at.push(place + step / 2);
      clock.push(last + step / 2);
    }
    place += step;
    last = sample.t;
    values.push(sample.total);
    at.push(place);
    clock.push(sample.t);
  });

  const measured = values.flatMap((value, i) => (value === null ? [] : [i]));
  const peak = measured.reduce((most, i) => Math.max(most, values[i]!), 0);
  const span = Math.max(1, place + Math.max(0, endedAt - last));
  const holes = measured.flatMap((i, n) =>
    n > 0 && i - measured[n - 1] > 1
      ? [{ from: at[measured[n - 1]], to: at[i] }]
      : [],
  );
  // The first and the last reading are always a little inside the live.
  if (measured.length)
    holes.push(
      ...[
        { from: 0, to: at[measured[0]] },
        { from: at[measured[measured.length - 1]], to: span },
      ].filter(({ from, to }) => to - from > reach * 2),
    );
  return {
    values,
    at,
    clock,
    span,
    reach,
    ...audienceScale(peak),
    peak,
    peakAt: at[measured.find((i) => values[i] === peak) ?? 0] ?? 0,
    measured,
    gaps: holes
      .filter(({ from, to }) => to - from >= span * SEEN)
      .sort((a, b) => a.from - b.from),
  };
}

/** Where an instant of the clock falls, in milliseconds of live. */
export function placeOf(curve: AudienceCurve, epoch: number): number {
  const { clock, at, span } = curve;
  if (!clock.length) return 0;
  let near = 0;
  for (let i = 1; i < clock.length; i++)
    if (Math.abs(clock[i] - epoch) < Math.abs(clock[near] - epoch)) near = i;
  return Math.max(0, Math.min(span, at[near] + epoch - clock[near]));
}

/** The clock at a point of the live. */
export function clockAt(curve: AudienceCurve, place: number): number {
  const { clock, at } = curve;
  let near = 0;
  for (let i = 1; i < at.length; i++)
    if (Math.abs(at[i] - place) < Math.abs(at[near] - place)) near = i;
  return clock[near] + place - at[near];
}

/** The reading closest to a point of the live, as a position in `measured`; -1 inside a hole. */
export function readingNear(curve: AudienceCurve, place: number): number {
  const { measured, at, reach } = curve;
  let near = -1;
  for (let n = 0; n < measured.length; n++)
    if (
      near < 0 ||
      Math.abs(at[measured[n]] - place) < Math.abs(at[measured[near]] - place)
    )
      near = n;
  return near >= 0 && Math.abs(at[measured[near]] - place) <= reach ? near : -1;
}

/** How high the line runs at a point of the live; null where nothing is known. */
export function levelAt(curve: AudienceCurve, place: number): number | null {
  const near = readingNear(curve, place);
  if (near < 0) return null;
  const { values, at, measured } = curve;
  const i = measured[near];
  const next = place > at[i] ? i + 1 : i - 1;
  const from = values[i]!;
  const to = values[next];
  if (to == null || at[next] === at[i]) return from;
  return from + (to - from) * ((place - at[i]) / (at[next] - at[i]));
}

export interface CurveShape {
  line: string;
  area: string;
}

function draw(
  points: { x: number; y: number; pen: boolean }[],
  height: number,
): CurveShape {
  let line = "";
  let area = "";
  const n = (value: number) => value.toFixed(1);
  points.forEach(({ x, y, pen }, i) => {
    const next = points[i + 1];
    line += `${pen ? "L" : "M"}${n(x)} ${n(y)}`;
    area += `${pen ? "" : `M${n(x)} ${n(height)}`}L${n(x)} ${n(y)}`;
    if (next?.pen) return;
    // A reading alone has no line to belong to, but its round end still draws a point.
    if (!pen) line += "h.1";
    area += `L${n(x)} ${n(height)}Z`;
  });
  return { line, area };
}

/** SVG paths of the curve, broken at its holes. */
export function curveShape(
  curve: AudienceCurve,
  width: number,
  height: number,
): CurveShape {
  return draw(
    downsampleSeries(curve.values).map(({ i, v, pen }) => ({
      x: (curve.at[i] / curve.span) * width,
      y: height - (v / curve.top) * height,
      pen,
    })),
    height,
  );
}

/** The same curve in the size of a word; null when it would say nothing. */
export function sparkShape(
  values: readonly (number | null)[] | undefined,
  width: number,
  height: number,
): CurveShape | null {
  const points = downsampleSeries(values ?? []);
  if (points.length < 2) return null;
  const most = Math.max(1, ...points.map(({ v }) => v));
  return draw(
    points.map(({ i, v, pen }) => ({
      x: (i / (values!.length - 1)) * width,
      y: height - (v / most) * height,
      pen,
    })),
    height,
  );
}
