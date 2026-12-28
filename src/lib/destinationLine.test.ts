import { describe, expect, it } from "vitest";
import {
  lineFacts,
  pictureShape,
  platformFacts,
  titleAccount,
  titleAccounts,
} from "./destinationLine";
import { defaultConfig, makeTarget } from "./factory";
import type { AppSettings, PlatformId, Target } from "./types";

const target = (platformId: PlatformId, patch: Partial<Target> = {}) => ({
  ...makeTarget(platformId),
  ...patch,
});
const settings = (patch: Partial<AppSettings> = {}): AppSettings => ({
  ...defaultConfig().settings,
  streamTitle: "Ranked",
  ...patch,
});
const MANUAL = { opensLive: [] };
const AUTO = { opensLive: ["youtube"] as const };

describe("titleAccount", () => {
  it("only reaches a platform whose account is signed in", () => {
    const twitch = target("twitch");
    const tiktok = target("tiktok");
    const all = [twitch, tiktok];
    expect(titleAccount(twitch, all, ["twitch"])).toBe("twitch");
    expect(titleAccount(twitch, all, [])).toBeUndefined();
    expect(titleAccount(tiktok, all, ["twitch"])).toBeUndefined();
  });

  it("feeds the first enabled channel of a platform with two", () => {
    const off = target("twitch", { enabled: false });
    const mine = target("twitch");
    const other = target("twitch");
    const all = [off, mine, other];
    expect(all.map((one) => titleAccount(one, all, ["twitch"]))).toEqual([
      undefined,
      "twitch",
      undefined,
    ]);
    expect(titleAccounts(all, ["twitch"])).toEqual(["twitch"]);
  });

  it("leaves out platforms that sit this live out", () => {
    const all = [target("kick"), target("youtube", { enabled: false })];
    expect(titleAccounts(all, ["kick", "youtube"])).toEqual(["kick"]);
  });
});

const shaped = (encoding: Partial<Target["encoding"]>) => {
  const tiktok = target("tiktok");
  return { ...tiktok, encoding: { ...tiktok.encoding, ...encoding } };
};
const SPLIT = {
  reframe: { layout: "split" },
} as unknown as Partial<Target["encoding"]>;

describe("pictureShape", () => {
  it("follows the preset, then who makes it vertical", () => {
    expect(pictureShape(target("twitch"))).toBe("landscape");
    expect(pictureShape(target("tiktok"))).toBe("portrait");
    expect(pictureShape(shaped({ preset: undefined }))).toBe("portrait");
    expect(pictureShape(shaped(SPLIT))).toBe("split");
    expect(pictureShape(shaped({ ...SPLIT, sourceFeed: "vertical" }))).toBe(
      "sent",
    );
  });
});

describe("platformFacts", () => {
  const facts = (
    one: Target,
    all = [one],
    ctx: typeof AUTO | typeof MANUAL = MANUAL,
  ) => platformFacts(one, all, ctx);

  it("says how each platform gets the live", () => {
    expect(facts(target("twitch"))).toEqual(["key"]);
    expect(facts(target("youtube"))).toEqual(["key"]);
    expect(facts(target("youtube"), undefined, AUTO)).toEqual(["account"]);
  });

  it("opens the live of the account only for its first platform turned on", () => {
    const [off, mine, second] = [
      target("youtube", { enabled: false }),
      target("youtube"),
      target("youtube"),
    ];
    const all = [off, mine, second];
    expect(all.map((one) => facts(one, all, AUTO))).toEqual([
      ["off"],
      ["account"],
      ["key"],
    ]);
  });

  it("names a vertical picture, and nothing else of one that is off", () => {
    expect(facts(target("tiktok"))).toEqual(["key", "portrait"]);
    expect(facts(shaped(SPLIT))).toEqual(["key", "split"]);
    expect(facts(shaped({ sourceFeed: "vertical" }))).toEqual([
      "key",
      "portrait",
    ]);
    expect(facts(target("tiktok", { enabled: false }))).toEqual(["off"]);
  });
});

describe("lineFacts", () => {
  it("says which title each platform gets", () => {
    const twitch = target("twitch");
    const from = (patch: Partial<AppSettings>, ctx = MANUAL) =>
      lineFacts(twitch, "twitch", settings(patch), ctx).find(
        (fact) => fact.kind === "title",
      )?.from;
    expect(from({})).toBe("shared");
    expect(from({ streamOverrides: { twitch: { title: "Só aqui" } } })).toBe(
      "own",
    );
    expect(from({ streamTitle: "  " })).toBe("kept");
  });

  it("knows that a broadcast opened without a title has none", () => {
    expect(
      lineFacts(
        target("youtube"),
        "youtube",
        settings({ streamTitle: "" }),
        AUTO,
      ),
    ).toEqual([
      { kind: "title", from: "none" },
      { kind: "privacy", value: "public" },
    ]);
  });

  it("lists tags, privacy and cover only where there are any", () => {
    const own = settings({
      streamOverrides: {
        twitch: { tags: ["FPS", "Ranked"] },
        kick: { tags: [] },
        youtube: { cover: "cover.jpg" },
      },
      youtubePrivacy: "unlisted",
    });
    expect(lineFacts(target("twitch"), "twitch", own, AUTO)).toContainEqual({
      kind: "tags",
      count: 2,
    });
    expect(lineFacts(target("kick"), "kick", own, AUTO)).toEqual([
      { kind: "title", from: "shared" },
    ]);
    expect(lineFacts(target("youtube"), "youtube", own, AUTO)).toEqual([
      { kind: "title", from: "shared" },
      { kind: "privacy", value: "unlisted" },
      { kind: "cover" },
    ]);
    expect(lineFacts(target("youtube"), "youtube", own, MANUAL)).toEqual([
      { kind: "title", from: "shared" },
      { kind: "cover" },
    ]);
  });

  it("tells the portrait picture first, and when the camera sits on top", () => {
    const tiktok = target("tiktok");
    expect(lineFacts(tiktok, undefined, settings(), MANUAL)).toEqual([
      { kind: "portrait", split: false },
      { kind: "title", from: "there" },
    ]);
    const split = {
      ...tiktok,
      encoding: {
        ...tiktok.encoding,
        reframe: { x: 0.5, y: 0.5, zoom: 1, layout: "split" as const },
      },
    };
    expect(lineFacts(split, undefined, settings(), MANUAL)[0]).toEqual({
      kind: "portrait",
      split: true,
    });
    // The vertical canvas of OBS arrives framed already.
    const canvas = {
      ...split,
      encoding: { ...split.encoding, sourceFeed: "vertical" as const },
    };
    expect(lineFacts(canvas, undefined, settings(), MANUAL)[0]).toEqual({
      kind: "portrait",
      split: false,
    });
  });
});
