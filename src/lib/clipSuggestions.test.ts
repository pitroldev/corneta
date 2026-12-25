import { describe, expect, it } from "vitest";
import { activityPeaks, reactionPeaks } from "./clipSuggestions";
import { loadI18n } from "./i18n/core";
import { parseSession, reportHighlights } from "./report";
import type { ReplayChatMessage, SessionSample } from "./types";

function line(t: number, a: string, m: string): ReplayChatMessage {
  return { t, a, m, p: "twitch", s: "channel" };
}

const opening = line(0, "viewer", "hello");
const lines = ["kkkkk", "Meu Deus", "😂", "WOW", "não acredito", "insano!"];
const burst = (t: number, n = 4) =>
  Array.from({ length: n }, (_, i) =>
    line(t + i * 200, "viewer" + i, lines[i % lines.length]),
  );

describe("clip suggestions from saved chat", () => {
  it("requires distinct participants reacting together and explains the strongest point", () => {
    expect(reactionPeaks([opening, ...burst(60_000, 3)], [])).toEqual([]);
    expect(
      reactionPeaks([opening, ...burst(60_000), ...burst(62_000, 6)], []),
    ).toMatchObject([{ kind: "reactions", count: 6, t: 63_000 }]);
  });

  it("understands a Spanish-speaking chat", () => {
    const reactions = [
      "jajajaj",
      "¡No puede ser!",
      "vamooos",
      "increíble",
      "qué jugada",
    ];
    const excited = reactions.map((m, i) =>
      line(60_000 + i * 200, "viewer" + i, m),
    );
    expect(reactionPeaks([opening, ...excited], [])).toMatchObject([
      { kind: "reactions", count: 5 },
    ]);
    expect(
      reactionPeaks(
        [line(100, "a", "clipéalo"), line(900, "b", "hagan un clip")],
        [],
      ),
    ).toMatchObject([{ kind: "requests", count: 2 }]);
    expect(
      reactionPeaks(
        [line(100, "a", "no clipeen eso"), line(900, "b", "clipéalo")],
        [],
      ),
    ).toEqual([]);
    const greeting = Array.from({ length: 6 }, (_, i) =>
      line(60_000 + i * 200, "viewer" + i, "vamos a jugar"),
    );
    expect(reactionPeaks([opening, ...greeting], [])).toEqual([]);
  });

  it("rejects numeric trends, repeated authors, moderation, commands, links and bots", () => {
    expect(
      reactionPeaks(
        [
          opening,
          ...Array.from({ length: 100 }, (_, i) =>
            line(40_000 + i, "viewer" + i, "67!!!"),
          ),
          ...Array.from({ length: 100 }, (_, i) =>
            line(50_000 + i, i % 2 ? "Alex" : "alex", "!clip"),
          ),
          line(51_000, "Nightbot", "wow"),
          line(51_000, "bot", "!play wow"),
          line(51_000, "spammer", "🔥 https://example.com"),
          { ...line(51_000, "one", "clipa"), deleted: true },
          { ...line(51_000, "two", "!clip"), sys: true },
          line(51_000, "three", "não clipa"),
        ],
        [],
      ),
    ).toEqual([]);
  });

  it("ignores identical long messages copied by many accounts", () => {
    const repeated = burst(60_000, 50).map((m) => ({
      ...m,
      m: "🔥 SHARE THIS WITH EVERYONE 🔥",
    }));
    expect(reactionPeaks([opening, ...repeated], [])).toEqual([]);
  });

  it("lets two explicit requests identify a moment even in a small chat", () => {
    expect(
      reactionPeaks(
        [line(100, "a", "!clip"), line(900, "b", "CLIPA ISSO")],
        [],
      ),
    ).toMatchObject([{ kind: "requests", t: 900, count: 2 }]);
  });

  it("does not bridge a missing interval or combine requests too far apart", () => {
    const a = line(1000, "a", "!clip");
    const b = line(4000, "b", "clip it");
    expect(reactionPeaks([a, b], [{ from: 2000, t: 3000 }])).toEqual([]);
    expect(reactionPeaks([a, { ...b, t: 11_000 }], [])).toEqual([]);
  });

  it("does not interpret the start of a busy chat or its usual reaction rate as a peak", () => {
    const steady = Array.from({ length: 200 }, (_, i) =>
      line(i * 1000, "u" + i, "wow"),
    );
    expect(reactionPeaks(steady, [])).toEqual([]);
    expect(
      reactionPeaks(
        steady.map((m, i) => ({ ...m, a: "user" + (i % 4) })),
        [],
      ),
    ).toEqual([]);
  });

  it("ranks across the whole session before spacing and capping suggestions", () => {
    const messages = [
      opening,
      ...Array.from({ length: 12 }, (_, i) =>
        burst((i + 1) * 120_000, 4 + i),
      ).flat(),
    ];
    const peaks = reactionPeaks(messages, []);
    expect(peaks.map((p) => p.count)).toEqual([15, 14, 13, 12, 11]);
    const recorded = reactionPeaks(messages, [], (peak) => peak.t < 1_000_000);
    expect(recorded.map((p) => p.count)).toEqual([11, 10, 9, 8, 7]);
    expect(
      reactionPeaks([opening, ...burst(40_000), ...burst(95_000, 12)], []),
    ).toMatchObject([{ count: 12 }]);
  });
});

function samples(spike: number[]): SessionSample[] {
  return [
    ...Array<number>(40).fill(0),
    ...spike,
    ...Array<number>(20).fill(0),
  ].map((chat, i) => ({ t: i * 2000, chat, targets: [] }));
}

describe("clip suggestions without a saved chat", () => {
  it("rejects a single noisy sample, a permanent increase and gaps in measurement", () => {
    expect(activityPeaks(samples([80]))).toEqual([]);
    expect(activityPeaks(samples([1, 1, 50, 1, 1]))).toEqual([]);
    expect(activityPeaks(samples(Array<number>(45).fill(5)))).toEqual([]);
    const partial = samples([6, 6, 6, 6]);
    partial[41].chat = undefined;
    expect(activityPeaks(partial)).toEqual([]);
  });

  it("detects a sustained local burst without extrapolating a two-second count", () => {
    expect(activityPeaks(samples([2, 4, 5, 5, 2]))).toMatchObject([
      { kind: "activity", t: 88_000, count: 18 },
    ]);
  });

  it("keeps raid traffic and disconnected targets out of clip suggestions", async () => {
    const { t } = await loadI18n("en");
    const data = parseSession(
      JSON.stringify({ kind: "meta", id: "1", startedAt: 0, platforms: [] }),
      t,
    )!;
    data.samples = samples([2, 4, 5, 5, 2]);
    data.alertEvents = [
      {
        t: 78_000,
        kind: "raid",
        amount: 100,
        user: "viewer",
        platform: "twitch",
      },
    ];
    expect(reportHighlights(data, t).map((h) => h.kind)).toEqual(["raid"]);
    data.alertEvents = [];
    for (const sample of data.samples) {
      sample.targets = [
        {
          id: "1",
          name: "channel",
          state: "error",
          bitrate: 0,
          fps: 0,
          dropped: 0,
        },
      ];
    }
    expect(reportHighlights(data, t)).toEqual([]);
  });
});
