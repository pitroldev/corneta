import type { SessionData, SessionMeta, SessionSummary } from "../types";
import { formatTag, type Locale } from "../i18n/locale";
import type { ReportAnalysis } from "../report";
import { historyTotals, historyTitles, summaryMetrics } from "../reportHistory";
import type { ReportI18n } from "./html";

export type Cell = string | number | null | undefined;

/** Use an explicit UTF-8 BOM so Excel detects encoding; a numeric escape remains visible in source. */
export const BOM = String.fromCharCode(0xfeff);

/** Keep list and decimal separators aligned with the export locale. */
interface Dialect {
  sep: string;
  decimal: string;
}

/** Excel splits columns on ";" wherever the comma is the decimal mark. */
function dialectOf(locale: Locale): Dialect {
  const comma = new Intl.NumberFormat(formatTag(locale))
    .format(0.5)
    .includes(",");
  return comma ? { sep: ";", decimal: "," } : { sep: ",", decimal: "." };
}

/** Prefix formula-like text with an apostrophe to prevent spreadsheet execution. */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeText(s: string, sep: string): string {
  const guarded = FORMULA_START.test(s) ? `'${s}` : s;
  return guarded.includes(sep) || /["\n\r]/.test(guarded)
    ? `"${guarded.replace(/"/g, '""')}"`
    : guarded;
}

/** Protect text only; negative numeric cells must remain numbers. */
function cell(v: Cell, dialect: Dialect): string {
  if (v == null) return "";
  if (typeof v === "number")
    return Number.isFinite(v) ? String(v).replace(".", dialect.decimal) : "";
  return escapeText(v, dialect.sep);
}

/** Use a UTF-8 BOM and CRLF for Windows spreadsheet compatibility. */
export function toCsv(rows: Cell[][], locale: Locale = "pt-BR"): string {
  const dialect = dialectOf(locale);
  return (
    BOM +
    rows
      .map((r) => r.map((v) => cell(v, dialect)).join(dialect.sep))
      .join("\r\n") +
    "\r\n"
  );
}

export interface HistoryRow {
  meta: SessionMeta;
  analysis: Pick<
    ReportAnalysis,
    "windows" | "verdict" | "viewers" | "chat" | "alerts" | "byChannel"
  >;
}

const isoDate = (ms: number) => {
  const d = new Date(ms);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const clock = (ms: number) => {
  const d = new Date(ms);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
};

const HISTORY_HEADER = [
  "reports.csv.history.date",
  "reports.csv.history.start",
  "reports.csv.history.durationMin",
  "reports.csv.history.platforms",
  "reports.csv.history.mode",
  "reports.csv.history.peakAudience",
  "reports.csv.history.avgAudience",
  "reports.csv.history.followersGained",
  "reports.csv.history.chatMessages",
  "reports.csv.history.subs",
  "reports.csv.history.bits",
  "reports.csv.history.raids",
  "reports.csv.history.raidViewers",
  "reports.csv.history.problemWindows",
  "reports.csv.history.verdict",
] as const;

/** One spreadsheet row per session, so the history export never holds every analysis at once. */
export function historyCells({ meta, analysis: a }: HistoryRow): Cell[] {
  return historyMetricCells(
    meta,
    summaryMetrics(a),
    historyTotals(a.alerts, a.byChannel.followersGained),
    a.verdict.title,
  );
}

function historyMetricCells(
  meta: SessionMeta,
  summary: ReturnType<typeof summaryMetrics>,
  totals: ReturnType<typeof historyTotals>,
  title: string,
): Cell[] {
  return [
    isoDate(meta.startedAt),
    clock(meta.startedAt),
    Math.round(meta.durationSec / 60),
    meta.platforms.map((p) => p.name).join(", "),
    meta.mode,
    summary.peakViewers,
    summary.avgViewers,
    totals.followersGained,
    summary.chatTotal,
    totals.subs,
    Math.round(totals.bits),
    totals.raids,
    totals.raidViewers,
    summary.problemWindows,
    title,
  ];
}

export function cachedHistoryCells(
  meta: SessionMeta,
  summary: SessionSummary | null | undefined,
  t: ReportI18n["t"],
): Cell[] | null {
  const history = summary?.history;
  if (!meta.sourceRevision || !summary || !history) return null;
  if (
    !Array.isArray(meta.platforms) ||
    meta.platforms.some((p) => typeof p?.name !== "string") ||
    typeof history.verdict !== "string" ||
    !Object.prototype.hasOwnProperty.call(historyTitles, history.verdict) ||
    ![
      history.durationSec,
      history.subs,
      history.bits,
      history.raids,
      history.raidViewers,
      summary.problemWindows,
    ].every(Number.isFinite) ||
    ![
      summary.peakViewers,
      summary.avgViewers,
      summary.chatTotal,
      history.followersGained,
    ].every((n) => n === null || Number.isFinite(n))
  )
    return null;
  return historyMetricCells(
    {
      ...meta,
      durationSec: history.durationSec,
      mode: meta.mode || "per-platform",
    },
    summary,
    history,
    t(historyTitles[history.verdict]),
  );
}

export function historyCsv(body: Cell[][], i18n: ReportI18n): string {
  return toCsv([HISTORY_HEADER.map((k) => i18n.t(k)), ...body], i18n.locale);
}

/** Audience and follower columns carry the last known value from their slower sampling cadence. */
export function seriesCsv(
  d: SessionData,
  a: ReportAnalysis,
  i18n: ReportI18n,
): string {
  const { t } = i18n;
  const channels = a.byChannel.channels;
  const targets = a.perTarget;
  const header = [
    t("reports.csv.series.relTimeS"),
    t("reports.csv.series.clock"),
    t("reports.csv.series.cpuPct"),
    t("reports.csv.series.gpuPct"),
    t("reports.csv.series.memoryPct"),
    t("reports.csv.series.obsRenderMs"),
    t("reports.csv.series.obsCongestionPct"),
    t("reports.csv.series.chatPerMin"),
    ...channels.map((c) =>
      t("reports.csv.series.chatPerMinFor", { source: c.source }),
    ),
    ...targets.flatMap((target) => [
      t("reports.csv.series.bitrateKbpsFor", { target: target.name }),
      t("reports.csv.series.stateFor", { target: target.name }),
      t("reports.csv.series.droppedFor", { target: target.name }),
    ]),
    ...channels
      .filter((c) => c.viewers.hasData)
      .map((c) =>
        t("reports.csv.series.watchingLastKnownFor", { source: c.source }),
      ),
  ];

  // Advance one pointer through the sorted audience series rather than rescanning per sample.
  const audienceChannels = channels.filter((c) => c.viewers.hasData);
  const lastKnown: (number | null)[] = audienceChannels.map(() => null);
  let vi = 0;

  const dialect = dialectOf(i18n.locale);
  const lines = [toCsv([header], i18n.locale)];
  for (const [i, s] of d.samples.entries()) {
    const dt = i > 0 ? (s.t - d.samples[i - 1].t) / 1000 : 2;
    const perMinute = (count?: number | null) =>
      s.chat == null ? null : dt > 0 ? Math.round(((count ?? 0) * 60) / dt) : 0;
    while (vi < d.viewerSamples.length && d.viewerSamples[vi].t <= s.t) {
      for (const [k, c] of audienceChannels.entries()) {
        const it = d.viewerSamples[vi].items.find(
          (x) => `${x.platform}:${x.source}` === c.key,
        );
        if (it?.viewers != null) lastKnown[k] = it.viewers;
        else if (c.audience !== undefined) lastKnown[k] = null;
      }
      vi++;
    }
    const row = [
      Math.round((s.t - d.meta.startedAt) / 1000),
      clock(s.t),
      s.cpu,
      s.gpu,
      s.memoryPct,
      s.obs ? Math.round(s.obs.avgRenderMs * 10) / 10 : null,
      s.obs ? Math.round(s.obs.congestion * 100) : null,
      perMinute(s.chat),
      ...channels.map((channel) => perMinute(s.chatBy?.[channel.key])),
      ...targets.flatMap((target) => {
        const sampleTarget = s.targets.find((x) => x.id === target.id);
        return [
          sampleTarget?.bitrate ?? null,
          sampleTarget?.state ?? null,
          sampleTarget?.dropped ?? null,
        ];
      }),
      ...lastKnown,
    ];
    lines.push(row.map((v) => cell(v, dialect)).join(dialect.sep) + "\r\n");
  }
  return lines.join("");
}
