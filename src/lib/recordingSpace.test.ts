import { describe, expect, it } from "vitest";
import { defaultConfig, makeTarget } from "./factory";
import {
  hoursThatFit,
  recordingGbPerHour,
  stepKeepGb,
  typedKeepGb,
} from "./recordingSpace";
import type { AppConfig } from "./types";

const config = (patch: Partial<AppConfig> = {}): AppConfig => ({
  ...defaultConfig(),
  mode: "passthrough",
  targets: [makeTarget("twitch")],
  ...patch,
});

describe("recordingGbPerHour", () => {
  it("counts what OBS really sends", () => {
    expect(recordingGbPerHour(config(), 6000)).toBeCloseTo(2.64, 2);
    expect(recordingGbPerHour(config(), 12_000)).toBeCloseTo(5.22, 2);
  });

  it("falls back to the bitrate recommended for OBS while its own is unknown", () => {
    const recommended = recordingGbPerHour(config(), null);
    expect(recommended).toBeGreaterThan(1);
    expect(recordingGbPerHour(config(), 0)).toBe(recommended);
  });

  it("still has an answer without any platform", () => {
    expect(recordingGbPerHour(config({ targets: [] }), null)).toBeCloseTo(
      1.14,
      2,
    );
  });
});

describe("hoursThatFit", () => {
  it("rounds to whole hours and never promises one that does not fit", () => {
    expect(hoursThatFit(20, 2.64)).toBe(8);
    expect(hoursThatFit(5, 4.9)).toBe(1);
    expect(hoursThatFit(5, 5.1)).toBe(0);
  });
});

describe("the limit of the recordings", () => {
  const walk = (from: number, up: boolean, steps: number) => {
    const seen = [];
    for (let gb = from, i = 0; i < steps; i++) {
      gb = stepKeepGb(gb, up);
      seen.push(gb);
    }
    return seen;
  };

  it("goes up and down through the same round numbers", () => {
    const up = walk(40, true, 9);
    expect(up).toEqual([45, 50, 60, 70, 80, 90, 100, 150, 200]);
    expect(walk(200, false, 9)).toEqual([...up].reverse().slice(1).concat(40));
  });

  it("lands on a round number from a typed one", () => {
    expect(stepKeepGb(23, true)).toBe(25);
    expect(stepKeepGb(23, false)).toBe(20);
    expect(stepKeepGb(730, true)).toBe(800);
  });

  it("stays between 5 GB and what the native settings accept", () => {
    expect(stepKeepGb(5, false)).toBe(5);
    expect(stepKeepGb(2000, true)).toBe(2048);
    expect(stepKeepGb(2048, false)).toBe(2000);
    expect(typedKeepGb("0", 20)).toBe(5);
    expect(typedKeepGb("9999", 20)).toBe(2048);
  });

  it("reads a typed number and ignores what is not one", () => {
    expect(typedKeepGb("37", 20)).toBe(37);
    expect(typedKeepGb(" 37 GB", 20)).toBe(37);
    expect(typedKeepGb("", 20)).toBe(20);
    expect(typedKeepGb("abc", 20)).toBe(20);
  });
});
