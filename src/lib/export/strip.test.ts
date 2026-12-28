import { describe, expect, it } from "vitest";
import {
  placeOn,
  settleStrip,
  spreadLabels,
  STRIP_MS,
  stripAround,
  stripTiles,
  widenStrip,
} from "./strip";

const range = (from: number, to: number) => ({
  startMs: from * 1000,
  endMs: to * 1000,
});

describe("what the strip shows", () => {
  const total = 3_600_000;
  const span = ({ fromMs, toMs }: { fromMs: number; toMs: number }) =>
    toMs - fromMs;

  it("puts the cut in the middle, with room to pull both ends", () => {
    expect(stripAround(range(100, 145), total)).toEqual({
      fromMs: 77_500,
      toMs: 167_500,
    });
    expect(span(stripAround(range(100, 400), total))).toBe(450_000);
    expect(stripAround(range(0, 45), total).fromMs).toBe(0);
    expect(stripAround(range(3_580, 3_600), total).toMs).toBe(total);
    expect(stripAround(range(0, 20), 20_000)).toEqual({
      fromMs: 0,
      toMs: 20_000,
    });
  });

  it("reaches further while an end is held against its side, up to the whole recording", () => {
    const view = stripAround(range(600, 645), total);
    let wide = view;
    for (let held = 0; held < 1_000; held += 50)
      wide = widenStrip(wide, "end", 50, total);
    expect(wide.fromMs).toBe(view.fromMs);
    // Fast enough for a longer clip in a second, slow enough to stop where one wants.
    expect(span(wide)).toBeGreaterThan(STRIP_MS + 20_000);
    expect(span(wide)).toBeLessThan(STRIP_MS + 60_000);
    expect(widenStrip(view, "end", 60_000, total).toMs).toBe(total);
    expect(widenStrip(view, "start", 60_000, total)).toEqual({
      fromMs: 0,
      toMs: view.toMs,
    });
  });

  it("settles only when an end lost its room or the cut got lost in the strip", () => {
    const view = stripAround(range(600, 645), total);
    expect(settleStrip(view, range(590, 650), total)).toBe(view);
    const { toMs } = view;
    const grown = { startMs: 600_000, endMs: toMs };
    expect(settleStrip(view, grown, total)).toEqual(stripAround(grown, total));
    const wide = { fromMs: 0, toMs: 900_000 };
    expect(settleStrip(wide, range(600, 645), total)).toEqual(view);
    // At the very end of the recording there is no more room to give.
    const last = stripAround(range(3_570, 3_600), total);
    expect(settleStrip(last, range(3_570, 3_600), total)).toBe(last);
    // Its end rounds to a hair before the end of this recording, for ever.
    const rounded = { startMs: 193_051, endMs: 253_691.209 };
    const there = stripAround(rounded, rounded.endMs);
    expect(there.toMs).toBeLessThan(rounded.endMs);
    expect(settleStrip(there, rounded, rounded.endMs)).toBe(there);
  });
});

describe("what goes where on the strip", () => {
  it("places an instant and a picture for each stretch of it", () => {
    const view = { fromMs: 10_000, toMs: 100_000 };
    expect(placeOn(view, 10_000)).toBe(0);
    expect(placeOn(view, 55_000)).toBe(0.5);
    expect(placeOn({ fromMs: 0, toMs: 0 }, 5)).toBe(0);
    const tiles = stripTiles(view, 3);
    expect(tiles).toHaveLength(3);
    expect(tiles[0].fromMs).toBe(10_000);
    expect(tiles[1]).toEqual({ fromMs: 40_000, toMs: 70_000 });
    expect(tiles[2].toMs).toBe(100_000);
  });

  it("keeps the times of both ends apart and inside", () => {
    expect(spreadLabels([200, 500], 700, 50)).toEqual([200, 500]);
    expect(spreadLabels([300, 320], 700, 50)).toEqual([285, 335]);
    expect(spreadLabels([0, 700], 700, 50)).toEqual([25, 675]);
    expect(spreadLabels([0, 20], 700, 50)).toEqual([25, 75]);
    expect(spreadLabels([690, 700], 700, 50)).toEqual([625, 675]);
  });
});
