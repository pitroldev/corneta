import { describe, expect, it } from "vitest";
import { featuredYear, periodsOf, retrospective } from "./retrospective";
import type { LiveSummary } from "./types";

const HOUR = 3_600_000;
let id = 0;
const live = (
  start: Date,
  hours: number,
  over: Partial<LiveSummary> = {},
): LiveSummary => ({
  id: String(++id),
  startedAt: start.getTime(),
  endedAt: start.getTime() + hours * HOUR,
  airSec: hours * 3600,
  mode: "per-platform",
  platforms: [],
  chat: 100,
  bits: 0,
  raidViewers: 0,
  recorded: false,
  ...over,
});
const audience = (
  avg: number,
  peak: number,
  avgByPlatform: Record<string, number>,
): LiveSummary["viewers"] => ({
  peak,
  peakAt: 0,
  avg,
  peakByPlatform: {},
  avgByPlatform,
  curve: [],
});

describe("retrospective", () => {
  it("weights the audience by how long each live ran and adds the platforms", () => {
    const year = retrospective(
      [
        live(new Date(2026, 2, 3, 20), 3, {
          viewers: audience(100, 150, { twitch: 60, youtube: 40 }),
        }),
        live(new Date(2026, 2, 9, 20), 1, {
          viewers: audience(300, 420, { twitch: 300 }),
          alerts: { sub: 2, raid: 1, member: 1 },
          followersGained: 12,
        }),
        live(new Date(2026, 7, 1, 20), 2, { followersGained: -3 }),
        live(new Date(2025, 11, 31, 20), 9),
      ],
      { year: 2026 },
    )!;
    expect(year.lives).toBe(3);
    expect(year.airSec).toBe(6 * 3600);
    expect(year.avgViewers).toBe((100 * 3 + 300) / 4);
    expect(year.platforms).toEqual([
      { id: "twitch", viewers: (60 * 3 + 300) / 4 },
      { id: "youtube", viewers: 40 },
    ]);
    expect(year.peak).toEqual({
      viewers: 420,
      at: new Date(2026, 2, 9, 20).getTime(),
    });
    expect(year.bars).toEqual([0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
    expect(year.chat).toBe(300);
    expect(year.subs).toBe(3);
    expect(year.followersGained).toBe(9);
  });

  it("shows a month by day, in hours", () => {
    const month = retrospective(
      [
        live(new Date(2026, 1, 1, 20), 2),
        live(new Date(2026, 1, 1, 10), 1.5),
        live(new Date(2026, 1, 28, 23), 4),
      ],
      { year: 2026, month: 1 },
    )!;
    expect(month.bars).toHaveLength(28);
    expect(month.bars[0]).toBe(3.5);
    expect(month.bars[27]).toBe(4);
    expect(month.avgViewers).toBeNull();
    expect(month.peak).toBeNull();
  });

  it("picks what drew the most people among what was really played", () => {
    const at = (day: number) => new Date(2026, 4, day, 20);
    const lives = [
      live(at(1), 4, {
        viewers: audience(80, 90, {}),
        categories: [{ name: "Minecraft", sec: 4 * 3600 }],
      }),
      live(at(2), 4, {
        viewers: audience(120, 130, {}),
        categories: [
          { name: "elden ring", sec: 3 * 3600 },
          { name: "Just Chatting", sec: 600 },
        ],
      }),
      live(at(3), 1, {
        viewers: audience(900, 900, {}),
        categories: [{ name: "Balatro", sec: 3600 }],
      }),
      live(at(4), 9, { categories: [{ name: "Minecraft", sec: 9 * 3600 }] }),
    ];
    expect(retrospective(lives, { year: 2026 })!.category).toEqual({
      name: "elden ring",
      lives: 1,
      sec: 3 * 3600,
      viewers: 120,
    });
    // Nobody measured the audience: the most played wins.
    expect(retrospective([lives[3]], { year: 2026 })!.category).toMatchObject({
      name: "Minecraft",
      viewers: null,
    });
  });

  it("ignores starts that never reached a platform", () => {
    const failed = live(new Date(2026, 5, 1), 5, { airSec: 0 });
    expect(retrospective([failed], { year: 2026 })).toBeNull();
    expect(periodsOf([failed])).toEqual([]);
  });

  it("lists the periods that have lives, newest first", () => {
    expect(
      periodsOf([
        live(new Date(2026, 0, 5), 1),
        live(new Date(2026, 11, 5), 1),
        live(new Date(2025, 6, 5), 1),
        live(new Date(2026, 0, 9), 1),
      ]),
    ).toEqual([
      { year: 2026, months: [11, 0] },
      { year: 2025, months: [6] },
    ]);
  });

  it("offers the finished year in December and through January", () => {
    const years = [{ year: 2027 }, { year: 2026 }];
    const on = (year: number, month: number) =>
      featuredYear(years, new Date(year, month, 10).getTime());
    expect(on(2026, 11)).toEqual({ year: 2026, finished: true });
    expect(on(2027, 0)).toEqual({ year: 2026, finished: true });
    expect(on(2027, 1)).toEqual({ year: 2027, finished: false });
    expect(featuredYear([], Date.now())).toBeNull();
    expect(
      featuredYear([{ year: 2024 }], new Date(2026, 5, 1).getTime()),
    ).toEqual({ year: 2024, finished: true });
  });
});
