import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Choice } from "../../components/Choice";
import { LineChart, type ChartSeries } from "../../components/LineChart";
import { useI18n } from "../../lib/i18n";
import {
  computeReportTrends,
  type ReportTrendWindow,
} from "../../lib/reportTrends";
import type { SessionMeta, SessionSummary } from "../../lib/types";
import { Figure } from "./Figure";
import { LivePlatforms } from "./LivePlatforms";

/** How the channel is going over the last lives; the caller knows there are enough of them. */
export function ReportsTrendsSection({
  id,
  sessions,
  summaries,
  onSelect,
}: {
  id: string;
  sessions: readonly SessionMeta[];
  summaries: Record<string, SessionSummary | null>;
  onSelect: (id: string) => void;
}) {
  const { t, tp, fmt } = useI18n();
  const [picked, setPicked] = useState<ReportTrendWindow>(7);
  const windows = ([7, 30, 50] as const).filter(
    (_, i, sizes) => !i || sessions.length > sizes[i - 1],
  );
  const size = windows.includes(picked) ? picked : 7;

  const trends = useMemo(
    () => computeReportTrends(sessions, summaries, size),
    [sessions, summaries, size],
  );
  const series = useMemo<ChartSeries[]>(() => {
    if (!trends?.audience.measuredSessions) return [];
    const all: ChartSeries[] = [
      {
        label: t("reports.trends.chart.avg"),
        color: "var(--color-ok)",
        values: trends.points.map((point) => point.avgViewers),
      },
      {
        label: t("reports.trends.chart.peak"),
        color: "var(--color-brass)",
        values: trends.points.map((point) => point.peakViewers),
        dashed: true,
      },
    ];
    return all.filter(({ values }) => values.some((value) => value != null));
  }, [trends, t]);
  if (!trends) return null;

  const { audience, bestPeak, chat, cadence, pendingCount, points } = trends;
  return (
    <section
      id={id}
      aria-label={t("reports.trends.title")}
      className="mt-3 rounded-lg bg-surface p-5"
    >
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-muted">
          {tp("reports.trends.subtitle", cadence.sessionCount)}
          {pendingCount > 0 && ` · ${t("reports.trends.loadingMore")}`}
        </p>
        {windows.length > 1 && (
          <Choice
            size="sm"
            label={t("reports.trends.window.label")}
            value={String(size)}
            options={windows.map((one) => ({
              value: String(one),
              label:
                one === 50
                  ? t("reports.trends.window.all")
                  : t("reports.trends.window.last", { n: one }),
            }))}
            onChange={(value) => setPicked(Number(value) as ReportTrendWindow)}
          />
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 @min-[42rem]:grid-cols-4">
        <Trend
          detail={
            !audience.measuredSessions
              ? t("reports.trends.stat.noAudience")
              : audience.measuredSessions < audience.totalSessions
                ? t("reports.trends.stat.measuredShare", {
                    measured: audience.measuredSessions,
                    total: audience.totalSessions,
                  })
                : t("reports.trends.stat.measuredAll", {
                    n: audience.measuredSessions,
                  })
          }
          note={
            audience.deltaPct != null &&
            t("reports.trends.stat.delta", {
              pct: `${audience.deltaPct > 0 ? "+" : ""}${audience.deltaPct}%`,
            })
          }
        >
          <Figure
            value={
              audience.avgViewers == null ? "—" : fmt.num(audience.avgViewers)
            }
            label={t("reports.trends.stat.avgViewers")}
          />
        </Trend>
        <Trend
          onClick={bestPeak ? () => onSelect(bestPeak.sessionId) : undefined}
          detail={
            bestPeak
              ? fmt.date(bestPeak.startedAt)
              : t("reports.trends.stat.noAudience")
          }
          note={
            bestPeak &&
            bestPeak.byPlatform.length > 1 && (
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                {bestPeak.byPlatform.map(({ platform, viewers }) => (
                  <span
                    key={platform}
                    className="inline-flex items-center gap-1 tabular-nums"
                  >
                    <LivePlatforms
                      platforms={[
                        { id: platform, name: platform, platformId: platform },
                      ]}
                      size={14}
                      className="[&>div]:shadow-none"
                    />
                    {fmt.num(viewers)}
                  </span>
                ))}
              </span>
            )
          }
        >
          <Figure
            value={bestPeak ? fmt.num(bestPeak.value) : "—"}
            label={t("reports.trends.stat.bestPeak")}
          />
        </Trend>
        <Trend
          detail={
            chat.hasData
              ? tp("reports.trends.stat.chatTotal", chat.total, {
                  count: fmt.num(chat.total),
                })
              : t("reports.trends.stat.noChat")
          }
          note={
            chat.markersTotal > 0 &&
            tp("reports.trends.stat.markers", chat.markersTotal, {
              count: fmt.num(chat.markersTotal),
            })
          }
        >
          <Figure
            value={
              chat.avgPerMin == null
                ? "—"
                : t("reports.trends.stat.chatRate", {
                    rate: fmt.num(chat.avgPerMin),
                  })
            }
            label={t("reports.trends.stat.chat")}
          />
        </Trend>
        <Trend
          detail={t("reports.trends.stat.avgDuration", {
            avg: fmt.dur(cadence.avgDurationSec),
          })}
          note={
            cadence.streamsPerWeek != null &&
            t("reports.trends.stat.cadence", {
              rate: fmt.num(cadence.streamsPerWeek),
            })
          }
        >
          <Figure
            value={fmt.dur(cadence.totalDurationSec)}
            label={t("reports.trends.stat.airtime")}
          />
        </Trend>
      </div>

      {series.length > 0 && points.length > 1 && (
        <div className="mt-6">
          <LineChart
            series={series}
            n={points.length}
            height={176}
            formatValue={(value) => fmt.num(Math.round(value))}
            formatX={(index) =>
              points[index] ? fmt.date(points[index].startedAt) : ""
            }
            onSeek={(index) => {
              if (points[index]) onSelect(points[index].sessionId);
            }}
            ariaLabel={t("reports.trends.chart.aria")}
          />
          <p className="mt-2 text-xs text-ink-faint">
            {t("reports.trends.chart.hint")}
          </p>
        </div>
      )}
    </section>
  );
}

function Trend({
  children,
  detail,
  note,
  onClick,
}: {
  children: ReactNode;
  detail: string;
  note?: ReactNode;
  onClick?: () => void;
}) {
  const facts = (
    <>
      {children}
      <span className="mt-2 block text-xs text-ink-muted">
        {detail}
        {onClick && (
          <ChevronRight className="ml-0.5 inline size-3.5" aria-hidden />
        )}
      </span>
      {note && (
        <span className="mt-1 block text-xs text-ink-muted">{note}</span>
      )}
    </>
  );
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className="-m-2.5 rounded-md p-2.5 text-left transition-colors hover:bg-surface-2"
    >
      {facts}
    </button>
  ) : (
    <div>{facts}</div>
  );
}
