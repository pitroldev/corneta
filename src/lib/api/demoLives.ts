import type { I18n } from "../i18n";
import { analyzeHistoryRow, parseSession } from "../report";
import type { LiveSummary } from "../types";

const DAY = 86_400_000;

/** Repeatable numbers, so the demo tells the same year on every visit. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

/** Browser stand-in for the native summary of a finished report. */
export function demoSummary(
  raw: string,
  t: I18n["t"],
  info: Pick<LiveSummary, "title" | "categories"> = {},
): LiveSummary | null {
  const data = parseSession(raw, t);
  if (!data) return null;
  const { meta } = data;
  const { viewers, chat, alerts, byChannel } = analyzeHistoryRow(data, t);
  const peak = data.viewerSamples.find((v) => v.total === viewers.peak);
  const byPlatform = (values: [string, number][]) => {
    const totals: Record<string, number> = {};
    for (const [platform, value] of values)
      totals[platform] = (totals[platform] ?? 0) + value;
    return totals;
  };
  return {
    id: meta.id,
    startedAt: meta.startedAt,
    // Like the engine, on the clock the live started with.
    endedAt: meta.startedAt + meta.durationSec * 1000,
    airSec: meta.durationSec,
    mode: meta.mode,
    platforms: meta.platforms,
    ...info,
    ...(viewers.hasData
      ? {
          viewers: {
            peak: viewers.peak,
            peakAt: peak?.t ?? meta.startedAt,
            avg: viewers.avg,
            peakByPlatform: byPlatform(
              (peak?.items ?? []).map((i) => [i.platform, i.viewers ?? 0]),
            ),
            avgByPlatform: byPlatform(
              byChannel.channels.map((c) => [c.platform, c.viewers.avg]),
            ),
            curve: data.viewerSamples
              .filter((_, i, all) => i % Math.ceil(all.length / 48) === 0)
              .map((v) => v.total),
          },
        }
      : {}),
    chat: chat.total,
    alerts: alerts.byKind,
    bits: alerts.bits,
    raidViewers: alerts.raidViewers,
    ...(byChannel.followersGained != null
      ? { followersGained: byChannel.followersGained }
      : {}),
    recorded: data.recordings.length > 0,
  };
}

/** Eleven months of lives older than the demo reports. */
export function demoLives(
  before: number,
  titles: string[],
  platforms: LiveSummary["platforms"],
): LiveSummary[] {
  const next = random(20_261_223);
  const games = [
    ["Minecraft", 1.25],
    ["Elden Ring", 1],
    ["Just Chatting", 0.7],
    ["Balatro", 0.55],
  ] as const;
  const lives: LiveSummary[] = [];
  for (let daysAgo = 21; daysAgo < 330; daysAgo += 1 + Math.floor(next() * 3)) {
    const day = new Date(before - daysAgo * DAY);
    day.setHours(19 + Math.floor(next() * 3), Math.floor(next() * 60), 0, 0);
    const startedAt = day.getTime();
    const minutes = 95 + Math.round(next() * 160);
    const [game, pull] =
      games[Math.min(games.length - 1, Math.floor(next() * next() * 6))];
    // The channel grew over the year.
    const size = (330 - daysAgo * 0.55) * pull * (0.75 + next() * 0.5);
    const shares = [0.56, 0.25, 0.19];
    const split = (total: number) =>
      Object.fromEntries(
        platforms.map((p, i) => [p.platformId, Math.round(total * shares[i])]),
      );
    const avg = Math.round(size * 0.68);
    const points = Math.min(48, Math.floor(minutes));
    lives.push({
      id: String(startedAt),
      startedAt,
      endedAt: startedAt + minutes * 60_000,
      airSec: minutes * 60,
      mode: "per-platform",
      platforms: [...platforms],
      title: titles[Math.floor(next() * titles.length)],
      categories: [{ name: game, sec: minutes * 60 }],
      viewers: {
        peak: Math.round(size),
        peakAt: startedAt + minutes * 42_000,
        avg,
        peakByPlatform: split(size),
        avgByPlatform: split(avg),
        curve: Array.from({ length: points }, (_, i) => {
          const x = i / (points - 1);
          const shape = Math.min(1, x * 6) * (0.72 + 0.28 * Math.sin(x * 3.6));
          return Math.round(size * shape * (0.94 + next() * 0.06));
        }),
      },
      chat: Math.round(size * (6 + next() * 9)),
      alerts: {
        follow: Math.round(next() * 22),
        sub: Math.round(next() * 7),
        resub: Math.round(next() * 9),
        raid: next() < 0.3 ? 1 : 0,
      },
      bits: Math.round(next() * 9) * 100,
      raidViewers: 0,
      followersGained: Math.round(next() * 26),
      recorded: next() < 0.6,
    });
  }
  return lives;
}
