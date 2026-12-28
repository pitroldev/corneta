import { describe, expect, it } from "vitest";
import summaryFixture from "../../src-tauri/tests/fixtures/live-summary.json";
import journal from "../../src-tauri/tests/fixtures/live-summary.ndjson?raw";
import { buildI18n } from "./i18n/core";
import { pt } from "./i18n/pt";
import {
  lastedSec,
  liveDurationSec,
  liveName,
  liveOnAir,
  liveRows,
  livesBefore,
  liveSubs,
  liveTitles,
  matchesSearch,
  percentFrom,
  searchText,
  usualLive,
  wasLive,
} from "./lives";
import { analyzeHistoryRow, parseSession, summarize } from "./report";
import type { LiveSummary, SessionMeta } from "./types";

const i18n = buildI18n("pt-BR", pt);
const { t } = i18n;

const live = (id: number, over: Partial<LiveSummary> = {}): LiveSummary => ({
  id: String(id),
  startedAt: id,
  endedAt: id + 3_600_000,
  airSec: 3_500,
  mode: "per-platform",
  platforms: [{ id: "a", name: "Twitch", platformId: "twitch" }],
  chat: 0,
  bits: 0,
  raidViewers: 0,
  recorded: false,
  ...over,
});
const report = (id: number): SessionMeta => ({
  id: String(id),
  startedAt: id,
  durationSec: 60,
  mode: "hybrid",
  platforms: [{ id: "k", name: "Kick", platformId: "kick" }],
});

// The native summary outlives the report, so its numbers must be the ones the report showed.
describe("native live summary", () => {
  const summary = summaryFixture as LiveSummary;
  const data = parseSession(journal, t)!;
  const analysis = analyzeHistoryRow(data, t);
  const row = summarize(data, analysis);

  it("keeps the audience the report shows", () => {
    expect(summary.viewers!.peak).toBe(row.peakViewers);
    expect(Math.round(summary.viewers!.avg)).toBe(row.avgViewers);
    expect(summary.viewers!.peakByPlatform).toEqual(row.peakByPlatform);
    for (const channel of analysis.byChannel.channels)
      expect(Math.round(summary.viewers!.avgByPlatform[channel.platform])).toBe(
        channel.viewers.avg,
      );
  });

  it("keeps the community totals the report shows", () => {
    expect(summary.chat).toBe(row.chatTotal);
    expect(summary.followersGained).toBe(row.history!.followersGained);
    expect(summary.alerts).toEqual(analysis.alerts.byKind);
    expect(liveSubs(summary)).toBe(row.history!.subs);
    expect(summary.bits).toBe(row.history!.bits);
    expect(summary.raidViewers).toBe(row.history!.raidViewers);
  });

  it("keeps when and where the live ran", () => {
    expect(summary.startedAt).toBe(data.meta.startedAt);
    expect(summary.endedAt).toBe(data.meta.endedAt);
    expect(liveDurationSec(summary)).toBe(data.meta.durationSec);
    expect(summary.platforms).toEqual(data.meta.platforms);
    expect(summary.recorded).toBe(data.recordings.length > 0);
  });
});

describe("list of lives", () => {
  it("joins reports with their summaries and appends the lives that lost theirs", () => {
    const rows = liveRows(
      [report(50), report(30)],
      [live(30), live(20), live(40), live(10, { airSec: 12 })],
    );
    expect(rows.map((row) => row.id)).toEqual(["50", "40", "30", "20"]);
    expect(rows[0].live).toBeUndefined();
    expect(rows[1].report).toBeUndefined();
    expect(rows[2].report && rows[2].live).toBeTruthy();
  });

  it("tells how long a live went on by its summary, which knows when the clock was set", () => {
    const summary = live(30);
    const list = { ...report(30), durationSec: 0 };
    expect(lastedSec({ report: list, live: summary })).toBe(
      liveDurationSec(summary),
    );
    expect(lastedSec({ report: { ...list, durationSec: 360 } })).toBe(360);
    expect(lastedSec({})).toBe(0);
  });

  it("names only the lives that had a title", () => {
    const titles = liveTitles([
      live(1, { title: "A noite do último chefe" }),
      live(2),
      live(3, { title: "" }),
    ]);
    expect([...titles]).toEqual([["1", "A noite do último chefe"]]);
  });

  it("does not call a failed start a live, but still lists its report", () => {
    const failed = live(30, { airSec: 0 });
    expect(wasLive(failed)).toBe(false);
    expect(liveRows([report(30)], [failed])).toHaveLength(1);
    expect(liveRows([], [failed])).toHaveLength(0);
  });
});

describe("live on air", () => {
  it("is the newest report while it has no summary", () => {
    expect(liveOnAir([report(1), report(3), report(2)], [live(2)])).toBe("3");
    expect(liveOnAir([report(3), report(2)], [live(3), live(2)])).toBeNull();
  });

  it("is unknown until the reports and the summaries are read", () => {
    expect(liveOnAir([report(3)], null)).toBeNull();
    expect(liveOnAir(null, [])).toBeNull();
    expect(liveOnAir([], [])).toBeNull();
  });
});

describe("name of a live", () => {
  const at = new Date(2026, 11, 26, 22, 2).getTime();
  const now = new Date(2026, 11, 27, 14).getTime();
  const game = [{ name: "Balatro", sec: 2_880 }];

  it("is its title, else the game, else the day", () => {
    const name = (over: Partial<LiveSummary>) =>
      liveName(live(at, over), at, now, i18n);
    expect(name({ title: " modo difícil até zerar ", categories: game })).toBe(
      "modo difícil até zerar",
    );
    expect(name({ title: "  ", categories: game })).toBe("Balatro");
    expect(name({})).toBe("Live de 26 de dezembro");
    expect(liveName(undefined, at, now, i18n)).toBe("Live de 26 de dezembro");
  });

  it("tells the year of an older one", () => {
    const old = new Date(2025, 2, 5, 21).getTime();
    expect(liveName(undefined, old, now, i18n)).toBe(
      "Live de 5 de março de 2025",
    );
  });
});

describe("search", () => {
  const now = new Date(2026, 11, 27, 14).getTime();
  const at = (month: number, day: number) =>
    new Date(2026, month - 1, day, 22, 2).getTime();
  const text = (startedAt: number, over: Partial<LiveSummary> = {}) =>
    searchText(liveRows([], [live(startedAt, over)])[0], now, "pt-BR");
  const boss = text(at(12, 26), {
    title: "Zerei o Chefão às cegas",
    categories: [{ name: "Pokémon Legends", sec: 600 }],
  });

  it("finds a live by title, game or platform, with or without accents", () => {
    for (const typed of [
      "zerei",
      "CHEFAO",
      "às cegas",
      "pokemon",
      "twitch",
      "  chefão   pokémon ",
    ])
      expect(matchesSearch(boss, typed), typed).toBe(true);
    expect(matchesSearch(boss, "zerei minecraft")).toBe(false);
  });

  it("finds a live by its day in any language", () => {
    for (const typed of [
      "26/12",
      "26/12/26",
      "26/12/2026",
      "26 de dezembro",
      "December 26",
      "diciembre",
      "sabado",
      "ontem",
      "yesterday",
      "ayer",
    ])
      expect(matchesSearch(boss, typed), typed).toBe(true);
    expect(matchesSearch(text(at(3, 5)), "5/3")).toBe(true);
    expect(matchesSearch(text(at(3, 5)), "05/03")).toBe(true);
  });

  it("does not take the year for a day", () => {
    const twelfth = text(at(12, 12));
    expect(matchesSearch(twelfth, "26")).toBe(false);
    expect(matchesSearch(twelfth, "26 de dezembro")).toBe(false);
    expect(matchesSearch(twelfth, "12 de dezembro")).toBe(true);
    expect(matchesSearch(twelfth, "2026")).toBe(true);
  });
});

describe("what is usual on a channel", () => {
  const viewers = (peak: number, avg: number): LiveSummary["viewers"] => ({
    peak,
    peakAt: 0,
    avg,
    peakByPlatform: {},
    avgByPlatform: {},
    curve: [],
  });
  const HOUR = 3_600_000;
  const measured = (hour: number, peak: number, chat = 100) =>
    live(hour * HOUR, { viewers: viewers(peak, peak / 2), chat });

  it("averages the ten lives before this one, never this one", () => {
    const lives = [
      ...Array.from({ length: 12 }, (_, i) =>
        measured(i + 1, i < 2 ? 9e6 : 100),
      ),
      measured(13, 5_000),
    ];
    const usual = usualLive(livesBefore(lives, 13 * HOUR));
    expect(usual).toEqual({ peak: 100, avg: 50, chat: 100, durationSec: 3600 });
  });

  it("says nothing with fewer than three lives that measured it", () => {
    const lives = [
      measured(1, 100),
      measured(2, 200, 0),
      live(3 * HOUR),
      live(4 * HOUR, { airSec: 5 }),
    ];
    expect(usualLive(livesBefore(lives, 9 * HOUR))).toEqual({
      peak: null,
      avg: null,
      chat: null,
      durationSec: 3600,
    });
  });

  it("reaches past the lives that could not be measured", () => {
    const lives = [
      measured(1, 100),
      measured(2, 100),
      measured(3, 100),
      ...Array.from({ length: 11 }, (_, i) => live((4 + i) * HOUR)),
    ];
    expect(usualLive(livesBefore(lives, 99 * HOUR)).peak).toBe(100);
  });

  it("compares only with something above zero", () => {
    expect(percentFrom(623, 582)).toBe(7);
    expect(percentFrom(50, 100)).toBe(-50);
    expect(percentFrom(50, 0)).toBeNull();
    expect(percentFrom(50, null)).toBeNull();
    expect(percentFrom(undefined, 100)).toBeNull();
  });
});
