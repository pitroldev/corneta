import { liveDurationSec, liveSubs, wasLive } from "./lives";
import type { LiveSummary, PlatformId } from "./types";

/** A whole year, or one of its months (0–11). */
export interface Period {
  year: number;
  month?: number;
}

export interface Retrospective {
  lives: number;
  airSec: number;
  first: number;
  last: number;
  /** The most people watching at once, over all platforms. */
  peak: { viewers: number; at: number } | null;
  /** Concurrent viewers over all platforms, weighted by how long each live ran. */
  avgViewers: number | null;
  /** The same average for each platform, largest first. */
  platforms: { id: PlatformId; viewers: number }[];
  /** What drew the most people; without any audience data, what took the most time. */
  category: {
    name: string;
    lives: number;
    sec: number;
    viewers: number | null;
  } | null;
  /** Lives in each month of a year, or hours on each day of a month. */
  bars: number[];
  chat: number;
  subs: number;
  followersGained: number | null;
}

/** One great evening with a new game does not make it the game of the year. */
const MIN_CATEGORY_SEC = 2 * 3600;

const inPeriod = (at: number, { year, month }: Period) => {
  const date = new Date(at);
  return (
    date.getFullYear() === year &&
    (month === undefined || date.getMonth() === month)
  );
};

/** Periods that have lives, newest first: years, and the months of each. */
export function periodsOf(
  lives: readonly LiveSummary[],
): { year: number; months: number[] }[] {
  const years = new Map<number, Set<number>>();
  for (const live of lives) {
    if (!wasLive(live)) continue;
    const date = new Date(live.startedAt);
    const months = years.get(date.getFullYear()) ?? new Set();
    years.set(date.getFullYear(), months.add(date.getMonth()));
  }
  return [...years]
    .map(([year, months]) => ({
      year,
      months: [...months].sort((a, b) => b - a),
    }))
    .sort((a, b) => b.year - a.year);
}

class Mean {
  private sum = 0;
  private weight = 0;
  add(value: number, weight: number) {
    this.sum += value * weight;
    this.weight += weight;
  }
  get value() {
    return this.weight > 0 ? this.sum / this.weight : null;
  }
}

function topCategory(lives: readonly LiveSummary[]) {
  const found = new Map<
    string,
    { name: string; lives: number; sec: number; mean: Mean }
  >();
  for (const live of lives)
    for (const { name, sec } of live.categories ?? []) {
      const key = name.toLocaleLowerCase();
      const entry = found.get(key) ?? {
        name,
        lives: 0,
        sec: 0,
        mean: new Mean(),
      };
      entry.lives++;
      entry.sec += sec;
      if (live.viewers) entry.mean.add(live.viewers.avg, sec);
      found.set(key, entry);
    }
  const all = [...found.values()].map(({ mean, ...rest }) => ({
    ...rest,
    viewers: mean.value,
  }));
  const measured = all.filter((c) => c.viewers !== null);
  const regular = measured.filter((c) => c.sec >= MIN_CATEGORY_SEC);
  const best = (regular.length ? regular : measured).sort(
    (a, b) => b.viewers! - a.viewers! || b.sec - a.sec,
  )[0];
  return best ?? all.sort((a, b) => b.sec - a.sec)[0] ?? null;
}

/** null when the period has no lives. */
export function retrospective(
  all: readonly LiveSummary[],
  period: Period,
): Retrospective | null {
  const lives = all.filter(
    (live) => wasLive(live) && inPeriod(live.startedAt, period),
  );
  if (!lives.length) return null;

  const { year, month } = period;
  const bars = new Array<number>(
    month === undefined ? 12 : new Date(year, month + 1, 0).getDate(),
  ).fill(0);
  const audience = new Mean();
  const platforms = new Map<string, Mean>();
  let airSec = 0;
  let chat = 0;
  let subs = 0;
  let followersGained: number | null = null;
  let peak: Retrospective["peak"] = null;
  for (const live of lives) {
    const sec = liveDurationSec(live);
    const date = new Date(live.startedAt);
    airSec += sec;
    if (month === undefined) bars[date.getMonth()]++;
    else bars[date.getDate() - 1] += sec / 3600;
    chat += live.chat;
    subs += liveSubs(live);
    if (live.followersGained != null)
      followersGained = (followersGained ?? 0) + live.followersGained;
    if (!live.viewers) continue;
    audience.add(live.viewers.avg, sec);
    if (!peak || live.viewers.peak > peak.viewers)
      peak = { viewers: live.viewers.peak, at: live.startedAt };
    for (const [id, avg] of Object.entries(live.viewers.avgByPlatform)) {
      const mean = platforms.get(id) ?? new Mean();
      mean.add(avg, sec);
      platforms.set(id, mean);
    }
  }
  const starts = lives.map((live) => live.startedAt);
  return {
    lives: lives.length,
    airSec,
    first: Math.min(...starts),
    last: Math.max(...starts),
    peak: peak && peak.viewers > 0 ? peak : null,
    avgViewers: audience.value,
    platforms: [...platforms]
      .map(([id, mean]) => ({ id: id as PlatformId, viewers: mean.value ?? 0 }))
      .filter((platform) => platform.viewers >= 0.5)
      .sort((a, b) => b.viewers - a.viewers),
    category: topCategory(lives),
    bars,
    chat,
    subs,
    followersGained,
  };
}

/** The year is told as finished in December, and stays on offer through January. */
export function featuredYear(
  years: readonly { year: number }[],
  now: number,
): { year: number; finished: boolean } | null {
  const date = new Date(now);
  const month = date.getMonth();
  const current = date.getFullYear();
  const wanted = month === 0 ? [current - 1, current] : [current];
  const year =
    wanted.find((year) => years.some((entry) => entry.year === year)) ??
    years[0]?.year;
  if (year === undefined) return null;
  return { year, finished: year < current || month === 11 };
}
