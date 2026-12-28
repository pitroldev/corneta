import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  airedSec,
  endedBy,
  endedOnScreen,
  leavesSummary,
  reportOf,
  type EndedLive,
} from "./endedLive";
import { defaultConfig, makeTarget } from "./factory";
import { liveTargetsSignature } from "./liveTargets";
import { onPageClock } from "./pageClock";
import type { EngineSnapshot, LiveSummary, TargetStatus } from "./types";

const START = 1_766_700_000_000;
const MIN = 60_000;

const news = (
  state: EngineSnapshot["state"],
  more: Partial<EngineSnapshot> = {},
): EngineSnapshot => ({ state, startedAt: null, targets: {}, ...more });

const live: EndedLive = {
  id: "mine",
  airedAt: START,
  airedMs: 134 * MIN,
  endedAt: START + 134 * MIN,
  title: "Rumo ao Radiante",
  platforms: [],
  recorded: true,
  dropped: false,
  wayBack: false,
};

describe("the live that ends", () => {
  beforeEach(() => vi.useFakeTimers({ now: START }));
  afterEach(() => vi.useRealTimers());

  const [first, second] = [makeTarget("youtube"), makeTarget("twitch")];
  const base = defaultConfig();
  const config = {
    ...base,
    targets: [first, second],
    settings: { ...base.settings, streamTitle: "  Rumo ao Radiante " },
  };
  const status = ({ id, name, platformId }: typeof first) =>
    ({ targetId: id, name, platformId, ownChannel: true }) as TargetStatus;
  const before = {
    snapshot: news("live", { startedAt: START, recording: true }),
    // The engine lists them in no order.
    targetsSignature: liveTargetsSignature({
      b: status(second),
      a: status(first),
    }),
    config,
  };

  it("keeps when it aired, its title, its platforms as arranged and whether it was recorded", () => {
    onPageClock(START);
    vi.advanceTimersByTime(MIN);
    const ended = endedBy(news("stopped"), before, START + MIN)!;
    expect(ended).toMatchObject({
      airedAt: START,
      airedMs: MIN,
      endedAt: START + MIN,
      title: "Rumo ao Radiante",
      recorded: true,
      dropped: false,
      wayBack: false,
    });
    expect(ended.platforms.map(({ id }) => id)).toEqual([first.id, second.id]);
  });

  it("was as long as it was, whatever the clock of the computer says now", () => {
    onPageClock(START);
    vi.advanceTimersByTime(90 * MIN);
    for (const now of [START - 60 * MIN, START + 240 * MIN]) {
      vi.setSystemTime(now);
      const ended = endedBy(news("stopped"), before, now)!;
      expect(airedSec(ended)).toBe(90 * 60);
      expect(leavesSummary(ended)).toBe(true);
    }
  });

  it("tells one that fell", () => {
    expect(
      endedBy(news("error", { dropped: true }), before, START + MIN)?.dropped,
    ).toBe(true);
  });

  it("is none while it goes on, nor when nothing was on the air", () => {
    expect(endedBy(news("live"), before, START)).toBeNull();
    expect(endedBy(news("starting"), before, START)).toBeNull();
    for (const state of ["starting", "stopped", "error"] as const)
      expect(
        endedBy(
          news("stopped"),
          { ...before, snapshot: news(state, { startedAt: START }) },
          START,
        ),
      ).toBeNull();
  });
});

describe("the summary on the Live screen", () => {
  const state = (over: Partial<Parameters<typeof endedOnScreen>[0]> = {}) => ({
    ended: live,
    snapshot: news("stopped"),
    errorClosed: false,
    ...over,
  });

  it("shows for a live that lasted a minute, not for a quick test", () => {
    expect(endedOnScreen(state())).toBe(live);
    expect(endedOnScreen(state({ ended: null }))).toBeNull();
    const test = { ...live, airedMs: MIN - 1 };
    expect(leavesSummary(test)).toBe(false);
    expect(endedOnScreen(state({ ended: test }))).toBeNull();
    expect(leavesSummary({ ...live, airedMs: MIN })).toBe(true);
  });

  it("waits until what went wrong is closed", () => {
    const fell = state({
      ended: { ...live, dropped: true },
      snapshot: news("error", { dropped: true }),
    });
    expect(endedOnScreen(fell)).toBeNull();
    expect(endedOnScreen({ ...fell, errorClosed: true })).toBe(fell.ended);
  });

  it("leaves the screen to the way back to a live that fell", () => {
    const fell = state({
      ended: { ...live, dropped: true, wayBack: true },
      snapshot: news("error", { dropped: true }),
      errorClosed: true,
    });
    expect(endedOnScreen(fell)).toBeNull();
  });
});

describe("the report of the live that ended", () => {
  // The clock of the computer was set, and by the dates all of them were on the air together.
  const report = (id: string) =>
    ({ id, startedAt: START, endedAt: START + MIN }) as LiveSummary;

  it("is its own, whatever the dates say", () => {
    const [before, mine, after] = ["before", "mine", "after"].map(report);
    expect(reportOf([after, before, mine], live)).toBe(mine);
    expect(reportOf([after, before], live)).toBeUndefined();
  });

  it("is none when the disk refused one", () => {
    expect(reportOf([report("before")], { id: undefined })).toBeUndefined();
  });
});
