import { describe, expect, it } from "vitest";
import { loadI18n } from "./i18n/core";
import { liveFigures } from "./liveFigures";
import type { UsualLive } from "./lives";

const usual: UsualLive = { peak: 500, avg: 400, chat: 900, durationSec: 3600 };

describe("liveFigures", () => {
  it("writes each number with its words and how far past the usual it went", async () => {
    const figures = liveFigures(
      { peak: 623, avg: 380.4, chat: 10975, followers: 81, subs: 1 },
      await loadI18n("en"),
      usual,
    );
    expect(figures.peak).toEqual({ value: "623", label: "at peak", above: 25 });
    expect(figures.avg).toEqual({
      value: "380",
      label: "on average",
      above: -5,
    });
    expect(figures.chat).toEqual({ value: "10,975", label: "messages" });
    expect(figures.followers).toEqual({ value: "+81", label: "followers" });
    expect(figures.subs).toEqual({ value: "1", label: "sub" });
  });

  it("keeps a measured zero audience and leaves out what nobody measured", async () => {
    const i18n = await loadI18n("en");
    expect(liveFigures({ peak: 0, avg: 0 }, i18n)).toEqual({
      peak: { value: "0", label: "at peak", above: null },
      avg: { value: "0", label: "on average", above: null },
      chat: null,
      followers: null,
      subs: null,
    });
    expect(
      Object.values(
        liveFigures(
          { peak: null, avg: null, chat: 0, followers: 0, subs: 0 },
          i18n,
          usual,
        ),
      ).filter(Boolean),
    ).toEqual([]);
  });

  it("tells a net count from the follows that came as alerts", async () => {
    const i18n = await loadI18n("en");
    expect(liveFigures({ followers: -3 }, i18n).followers).toEqual({
      value: "-3",
      label: "followers",
    });
    expect(
      liveFigures({ followers: 1, onlyNewFollowers: true }, i18n).followers,
    ).toEqual({ value: "+1", label: "new follower" });
  });
});
