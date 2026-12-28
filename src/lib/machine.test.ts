import { describe, expect, it } from "vitest";
import { machineVerdict, markSkips } from "./machine";
import type { ObsStats } from "./types";

const obs = (renderSkipped: number, outputSkipped = 0): ObsStats => ({
  activeFps: 60,
  avgRenderMs: 4,
  renderSkipped,
  outputSkipped,
  congestion: 0,
});

describe("machineVerdict", () => {
  const level = (cpu?: number, gpu?: number, memoryPct?: number) =>
    machineVerdict({ cpu, gpu, memoryPct, skipping: false });

  it("has room to spare below the usual marks", () => {
    expect(level(60, 45).level).toBe("easy");
    expect(level(30).level).toBe("easy");
  });

  it("does not blame a game for using the whole graphics card", () => {
    expect(level(55, 99)).toEqual({ level: "coping", full: null });
    expect(level(80, 60).level).toBe("coping");
  });

  it("warns about a full processor or memory", () => {
    expect(level(95, 99)).toEqual({ level: "strained", full: "cpu" });
    expect(level(40, 99, 95)).toEqual({ level: "strained", full: "memory" });
  });

  it("calls it losing only when OBS skips frames, and says what is full", () => {
    expect(machineVerdict({ cpu: 40, gpu: 98, skipping: true })).toEqual({
      level: "losing",
      full: "gpu",
    });
    expect(machineVerdict({ skipping: true })).toEqual({
      level: "losing",
      full: null,
    });
  });

  it("says nothing before the first read", () => {
    expect(level().level).toBe("unknown");
  });
});

describe("skipped frames", () => {
  it("counts only what OBS skipped while Corneta watched", () => {
    expect(markSkips([], undefined, obs(900), 0)).toEqual([]);
    expect(markSkips([], obs(900), obs(900), 0)).toEqual([]);
    expect(markSkips([], obs(900), obs(903, 2), 5)).toEqual([
      { at: 5, frames: 5 },
    ]);
  });

  it("starts over with an OBS that opened again", () => {
    expect(markSkips([], obs(900), obs(3), 0)).toEqual([]);
  });
});
