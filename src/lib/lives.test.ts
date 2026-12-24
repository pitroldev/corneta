import { describe, expect, it } from "vitest";
import summaryFixture from "../../src-tauri/tests/fixtures/live-summary.json";
import journal from "../../src-tauri/tests/fixtures/live-summary.ndjson?raw";
import { buildI18n } from "./i18n/core";
import { pt } from "./i18n/pt";
import {
  liveDurationSec,
  liveRows,
  liveSubs,
  liveTitles,
  rowText,
  wasLive,
} from "./lives";
import { analyzeHistoryRow, parseSession, summarize } from "./report";
import type { LiveSummary, SessionMeta } from "./types";

const { t } = buildI18n("pt-BR", pt);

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

  it("finds a live by title, game, platform or date", () => {
    const [row] = liveRows(
      [],
      [
        live(30, {
          title: "Zerei o Chefe",
          categories: [{ name: "Elden Ring", sec: 600 }],
        }),
      ],
    );
    const text = rowText(row, () => "18 de nov.");
    for (const term of ["zerei", "elden", "twitch", "nov", "per-platform"])
      expect(text).toContain(term);
  });
});
