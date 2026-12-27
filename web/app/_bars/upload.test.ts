import { describe, expect, it } from "vitest";
import { bandFit, estimate } from "../../../src/lib/estimates";
import { defaultConfig, makeTarget } from "../../../src/lib/factory";
import { PLATFORM_IDS, type PlatformId } from "../_components/platform-logos";
import { fits, shelve, uploads } from "./upload";

const appUpload = (chosen: readonly PlatformId[]) =>
  estimate({
    ...defaultConfig(),
    mode: "hybrid",
    targets: chosen.map((id) => makeTarget(id)),
  }).uploadKbps;

const total = (chosen: readonly PlatformId[]) =>
  [...uploads(chosen).values()].reduce((sum, mbps) => sum + mbps, 0);

const SETS: PlatformId[][] = [
  ["twitch"],
  ["youtube"],
  ["tiktok"],
  ["twitch", "youtube", "kick"],
  ["twitch", "youtube", "kick", "facebook"],
  ["youtube", "tiktok", "instagram"],
  ["youtube", "custom", "x"],
  [...PLATFORM_IDS],
];

describe("landing page upload estimate", () => {
  it.each(SETS)("matches the desktop app for %s", (...chosen) => {
    expect(Math.round(total(chosen) * 1000)).toBe(appUpload(chosen));
  });

  it("uses the same comfort margin as the desktop app", () => {
    const words = { ok: "ok", warn: "tight", bad: "short" } as const;
    for (const upload of [10, 18.4, 18.6, 22, 22.3, 40]) {
      const verdict = bandFit(18512, upload);
      if (verdict === "unknown") throw new Error("Upload was given");
      expect(fits(18.512, upload)).toBe(words[verdict]);
    }
  });
});

describe("shelf of destinations", () => {
  const ids = ["x", "tiktok", "kick", "youtube", "twitch"] as const;

  it("stands side by side everything the upload holds", () => {
    const places = [...shelve(ids, ids, 40).values()];
    expect(places.every(({ state }) => state === "in")).toBe(true);
    for (let i = 1; i < places.length; i++)
      expect(places[i].at).toBeCloseTo(
        places[i - 1].at + places[i - 1].mbps,
        6,
      );
  });

  it("never fills the shelf past the upload and leaves the rest outside", () => {
    for (const upload of [2, 5, 9.5, 14]) {
      const places = [...shelve(ids, ids, upload).values()];
      const inside = places.filter(({ state }) => state === "in");
      expect(
        inside.reduce((sum, { mbps }) => sum + mbps, 0),
      ).toBeLessThanOrEqual(upload);
      for (const { at, state } of places)
        if (state === "spill") expect(at).toBeGreaterThanOrEqual(upload);
    }
  });

  it("keeps the ones turned off in order, at no cost", () => {
    const places = shelve(ids, ["kick"], 20);
    expect(places.get("kick")).toMatchObject({ at: 0, state: "in" });
    expect(
      ["x", "tiktok", "youtube", "twitch"].map((id) => places.get(id as "x")),
    ).toEqual([0, 1, 2, 3].map((at) => ({ at, mbps: 0, state: "off" })));
  });
});
