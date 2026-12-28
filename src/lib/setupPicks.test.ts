import { describe, expect, it } from "vitest";
import { defaultConfig, makeTarget } from "./factory";
import { SETUP_PLATFORMS } from "./platforms";
import { markedAtFirst, ownTargets, withMarked } from "./setupPicks";
import type { AppConfig, PlatformId, Target } from "./types";

const list = (config: AppConfig) =>
  config.targets.map(({ platformId, enabled }) => [platformId, enabled]);

const withTargets = (...targets: Target[]): AppConfig => ({
  ...defaultConfig(),
  targets,
});

const target = (platformId: PlatformId, patch: Partial<Target> = {}) => ({
  ...makeTarget(platformId),
  ...patch,
});

describe("the first time setup opens", () => {
  const config = defaultConfig();
  const own = ownTargets(config.targets, true);

  it("marks nothing", () => {
    expect(own.size).toBe(0);
    expect(markedAtFirst(config.targets, own)).toEqual([]);
  });

  it("leaves only what was marked, in the order it was marked", () => {
    const next = withMarked(config, ["youtube", "custom"], own);
    expect(list(next)).toEqual([
      ["youtube", true],
      ["custom", true],
    ]);
  });

  it("takes back a platform it had just added", () => {
    const first = withMarked(config, ["kick", "custom"], own);
    expect(list(withMarked(first, ["kick"], own))).toEqual([["kick", true]]);
  });

  it.each([
    ["a key", { hasKey: true }],
    ["an address", { ingestUrl: "rtmps://live.example.com/app" }],
  ])("only turns off one that got %s meanwhile", (_, patch) => {
    const first = withMarked(config, ["kick", "custom"], own);
    const filled = {
      ...first,
      targets: first.targets.map((one) =>
        one.platformId === "custom" ? { ...one, ...patch } : one,
      ),
    };
    const next = withMarked(filled, ["kick"], own);
    expect(list(next)).toEqual([
      ["kick", true],
      ["custom", false],
    ]);
    // Marking it again brings the same one back, with what was filled in.
    const again = withMarked(next, ["kick", "custom"], own);
    expect(again.targets[1]).toEqual(filled.targets[1]);
  });

  it("does not take the scheme alone for an address", () => {
    const first = withTargets(target("custom", { ingestUrl: "rtmp://" }));
    expect(list(withMarked(first, ["kick"], new Map()))).toEqual([
      ["kick", true],
    ]);
  });
});

describe("setup over a list that was already there", () => {
  const on = target("twitch", { hasKey: true });
  const off = target("kick", { hasKey: true, enabled: false });
  const unset = target("tiktok");
  const config = withTargets(on, off, unset);

  it.each([true, false])(
    "opens with what is on marked (fresh: %s)",
    (fresh) => {
      const own = ownTargets(config.targets, fresh);
      expect(own.size).toBe(3);
      expect(markedAtFirst(config.targets, own)).toEqual(["twitch", "tiktok"]);
    },
  );

  it("counts the starter list as the streamer's when it is redone", () => {
    const { targets } = defaultConfig();
    expect(markedAtFirst(targets, ownTargets(targets, false))).toEqual([
      "twitch",
      "youtube",
    ]);
  });

  it("turns off what was unmarked and never deletes it", () => {
    const own = ownTargets(config.targets, false);
    expect(list(withMarked(config, ["kick"], own))).toEqual([
      ["twitch", false],
      ["kick", true],
      ["tiktok", false],
    ]);
  });

  it("changes nothing when nothing changed", () => {
    const own = ownTargets(config.targets, false);
    const marked = markedAtFirst(config.targets, own);
    expect(withMarked(config, marked, own)).toEqual(config);
  });

  it("brings back the ones of a platform that were on, and only those", () => {
    const main = target("custom", { name: "Main", hasKey: true });
    const spare = target("custom", { name: "Spare", enabled: false });
    const before = withTargets(on, spare, main);
    const own = ownTargets(before.targets, false);
    const without = withMarked(before, ["twitch"], own);
    expect(list(without).map(([, enabled]) => enabled)).toEqual([
      true,
      false,
      false,
    ]);
    expect(withMarked(without, ["twitch", "custom"], own)).toEqual(before);
  });

  it("turns one on when all of a platform were off", () => {
    const one = target("custom", { name: "One", enabled: false });
    const two = target("custom", { name: "Two", enabled: false });
    const before = withTargets(on, one, two);
    const own = ownTargets(before.targets, false);
    expect(list(withMarked(before, ["twitch", "custom"], own))).toEqual([
      ["twitch", true],
      ["custom", true],
      ["custom", false],
    ]);
  });
});

it("offers every platform, the streamer's own server included", () => {
  const config = defaultConfig();
  const own = ownTargets(config.targets, true);
  const next = withMarked(config, SETUP_PLATFORMS, own);
  expect(next.targets.map(({ platformId }) => platformId).sort()).toEqual(
    [...SETUP_PLATFORMS].sort(),
  );
  expect(SETUP_PLATFORMS).toContain("custom");
});
