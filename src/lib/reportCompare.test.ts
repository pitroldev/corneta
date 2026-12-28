import { describe, expect, it } from "vitest";
import type { UsualLive } from "./lives";
import { compareLive } from "./reportCompare";
import type { LiveSummary } from "./types";

const live: UsualLive = { peak: 600, avg: 400, chat: 900, durationSec: 3600 };
const unknown: UsualLive = {
  peak: null,
  avg: null,
  chat: null,
  durationSec: null,
};
const previous: LiveSummary = {
  id: "before",
  startedAt: 0,
  endedAt: 7_200_000,
  airSec: 7200,
  mode: "hybrid",
  platforms: [],
  viewers: {
    peak: 800,
    peakAt: 0,
    avg: 400,
    peakByPlatform: {},
    avgByPlatform: {},
    curve: [],
  },
  chat: 0,
  bits: 0,
  raidViewers: 0,
  recorded: false,
};

describe("compareLive", () => {
  it("tells how far each number is from the usual and from the live before", () => {
    expect(compareLive(live, { ...unknown, peak: 500 }, previous)).toEqual([
      {
        measure: "peak",
        usual: { value: 500, pct: 20 },
        previous: { value: 800, pct: -25 },
      },
      { measure: "avg", usual: null, previous: { value: 400, pct: 0 } },
      {
        measure: "durationSec",
        usual: null,
        previous: { value: 7200, pct: -50 },
      },
    ]);
  });

  it("leaves out what this live did not measure and what there is nothing to put beside", () => {
    expect(
      compareLive({ ...unknown, durationSec: 60 }, live, undefined),
    ).toEqual([
      {
        measure: "durationSec",
        usual: { value: 3600, pct: -98 },
        previous: null,
      },
    ]);
    expect(compareLive(live, unknown, undefined)).toEqual([]);
  });
});
