import type { I18n, Locale } from "./i18n";
import { daySearchWords, longDay } from "./liveDays";
import type { AlertKind, LiveSummary, SessionMeta } from "./types";

export const SUB_KINDS: AlertKind[] = [
  "sub",
  "resub",
  "subgift",
  "member",
  "upgrade",
];

/** A start that never reached a platform, or a quick test, is not one of the user's lives. */
const MIN_AIR_SEC = 60;

export const wasLive = ({ airSec }: Pick<LiveSummary, "airSec">): boolean =>
  airSec >= MIN_AIR_SEC;

export const liveDurationSec = (live: LiveSummary): number =>
  Math.max(0, Math.round((live.endedAt - live.startedAt) / 1000));

export const liveSubs = (live: LiveSummary): number =>
  SUB_KINDS.reduce((sum, kind) => sum + (live.alerts?.[kind] ?? 0), 0);

/** Stream titles by live, for the ones that had a title. */
export const liveTitles = (
  lives: readonly LiveSummary[],
): ReadonlyMap<string, string> =>
  new Map(lives.flatMap(({ id, title }) => (title ? [[id, title]] : [])));

export interface LiveRow {
  id: string;
  startedAt: number;
  /** Absent once retention removed the report. */
  report?: SessionMeta;
  /** Absent while the live runs, or when its report could not be read. */
  live?: LiveSummary;
}

/** Only the summary knows of a clock of the computer that was set during the live. */
export const lastedSec = ({
  report,
  live,
}: Pick<LiveRow, "report" | "live">): number =>
  live ? liveDurationSec(live) : (report?.durationSec ?? 0);

/** Every report, plus the lives of which only the summary is left. Newest first. */
export function liveRows(
  reports: readonly SessionMeta[],
  lives: readonly LiveSummary[],
): LiveRow[] {
  const summaries = new Map(lives.map((live) => [live.id, live]));
  const rows: LiveRow[] = reports.map((report) => {
    const live = summaries.get(report.id);
    summaries.delete(report.id);
    return { id: report.id, startedAt: report.startedAt, report, live };
  });
  for (const live of summaries.values())
    if (wasLive(live))
      rows.push({ id: live.id, startedAt: live.startedAt, live });
  return rows.sort((a, b) => b.startedAt - a.startedAt);
}

/** While something is on air, the report of it: the newest one, which has no summary until it ends. */
export function liveOnAir(
  reports: readonly SessionMeta[] | null,
  lives: readonly LiveSummary[] | null,
): string | null {
  const [newest] = [...(reports ?? [])].sort(
    (a, b) => b.startedAt - a.startedAt,
  );
  return newest && lives && !lives.some(({ id }) => id === newest.id)
    ? newest.id
    : null;
}

/** What a live goes by: its title, else the game, else the day it ran. */
export const liveName = (
  live: Pick<LiveSummary, "title" | "categories"> | undefined,
  startedAt: number,
  now: number,
  { t, locale }: Pick<I18n, "t" | "locale">,
): string =>
  live?.title?.trim() ||
  live?.categories?.[0]?.name ||
  t("lives.unnamed", { day: longDay(startedAt, now, locale) });

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The words a search can match: what the live was about, where it went and when it ran. */
export function searchText(
  { startedAt, report, live }: LiveRow,
  now: number,
  locale: Locale,
): string {
  const words = [
    live?.title,
    ...(live?.categories ?? []).map((category) => category.name),
    ...(report ?? live)!.platforms.flatMap((one) => [one.name, one.platformId]),
    ...daySearchWords(startedAt, now, locale),
  ];
  return ` ${plain(words.filter(Boolean).join(" "))}`;
}

/** Every typed word has to be there. A number counts from its first digit: 26 is not all of 2026. */
export const matchesSearch = (text: string, typed: string): boolean =>
  plain(typed)
    .split(/\s+/)
    .every((word) => text.includes(/^\d/.test(word) ? ` ${word}` : word));

/** How many lives tell what is usual on a channel, and how few still tell nothing. */
const USUAL_LIVES = 10;
const USUAL_MIN = 3;

/** What the lives before this one usually get; null while too few of them measured it. */
export interface UsualLive {
  peak: number | null;
  avg: number | null;
  chat: number | null;
  durationSec: number | null;
}

/** The lives that came before a moment, newest first. */
export const livesBefore = (
  lives: readonly LiveSummary[],
  at: number,
): LiveSummary[] =>
  lives
    .filter((live) => live.startedAt < at && wasLive(live))
    .sort((a, b) => b.startedAt - a.startedAt);

export function usualLive(earlier: readonly LiveSummary[]): UsualLive {
  const mean = (read: (live: LiveSummary) => number | undefined) => {
    const values = earlier
      .flatMap((live) => read(live) ?? [])
      .slice(0, USUAL_LIVES);
    return values.length < USUAL_MIN
      ? null
      : values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  return {
    peak: mean((live) => live.viewers?.peak),
    avg: mean((live) => live.viewers?.avg),
    // No messages at all means no chat was connected, not a silent one.
    chat: mean((live) => live.chat || undefined),
    durationSec: mean(liveDurationSec),
  };
}

/** How far a number is from another one, in whole percent; null when there is nothing to compare. */
export const percentFrom = (
  value: number | null | undefined,
  other: number | null | undefined,
): number | null =>
  value == null || !other || other < 0
    ? null
    : Math.round(((value - other) / other) * 100);
