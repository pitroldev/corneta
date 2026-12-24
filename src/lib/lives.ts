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

export const wasLive = (live: LiveSummary): boolean =>
  live.airSec >= MIN_AIR_SEC;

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

/** The words a search can match: what the live was about, where it went and how it ran. */
export function rowText(row: LiveRow, date: (at: number) => string): string {
  const { report, live } = row;
  return [
    row.id,
    date(row.startedAt),
    report?.mode ?? live?.mode,
    live?.title,
    ...(live?.categories ?? []).map((category) => category.name),
    ...(report ?? live)!.platforms.map((platform) => platform.name),
  ]
    .filter(Boolean)
    .join("\n")
    .toLocaleLowerCase();
}
