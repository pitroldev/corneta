import { useMemo, useState } from "react";
import { useI18n } from "../../lib/i18n";
import { lasted, shortDay } from "../../lib/liveDays";
import type { UsualLive } from "../../lib/lives";
import { compareLive, type Compared } from "../../lib/reportCompare";
import type { ReportAnalysis } from "../../lib/report";
import type { LiveSummary, SessionMeta } from "../../lib/types";
import { ReportFold } from "./ReportFold";

const NAME = {
  peak: "reports.viewers.peak",
  avg: "reports.stat.avg",
  chat: "reports.stat.messages",
  durationSec: "reports.trends.stat.airtime",
} as const;

/** The live next to the ones before it. Losses belong here, never at the top of the report. */
export function ReportCompareSection({
  meta,
  analysis: { viewers, chat },
  usual,
  previous,
  now,
}: {
  meta: SessionMeta;
  analysis: ReportAnalysis;
  usual: UsualLive;
  previous: LiveSummary | undefined;
  now: number;
}) {
  const { t, fmt, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const rows = useMemo(
    () =>
      compareLive(
        {
          peak: viewers.hasData ? viewers.peak : null,
          avg: viewers.hasData ? viewers.avg : null,
          chat: chat.hasData ? chat.total : null,
          durationSec: meta.durationSec,
        },
        usual,
        previous,
      ),
    [viewers, chat, meta.durationSec, usual, previous],
  );
  const hasUsual = rows.some((row) => row.usual);
  const hasPrevious = rows.some((row) => row.previous);
  if (!rows.length) return null;

  const side = (measure: Compared["measure"], against: Compared["usual"]) =>
    against && (
      <>
        <b className="tabular-nums">
          {measure === "durationSec"
            ? lasted(against.value, fmt)
            : fmt.num(Math.round(against.value))}
        </b>
        <span className="ml-2 tabular-nums text-ink-muted">
          {against.pct === 0
            ? t("reports.compare.same")
            : `${against.pct > 0 ? "+" : ""}${against.pct}%`}
        </span>
      </>
    );

  return (
    <ReportFold
      title={t("reports.compare.title")}
      fact={t(
        !hasPrevious
          ? "reports.compare.withUsual"
          : hasUsual
            ? "reports.compare.both"
            : "reports.compare.withPrevious",
      )}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <table className="w-full max-w-xl text-left text-sm">
        <thead className="text-[13px] text-ink-muted">
          <tr>
            <td className="w-40" />
            {hasUsual && (
              <th scope="col" className="pb-2 font-medium">
                {t("reports.compare.usual")}
              </th>
            )}
            {hasPrevious && (
              <th scope="col" className="pb-2 font-medium">
                {t("reports.compare.previous")} (
                {shortDay(previous!.startedAt, now, locale)})
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.measure} className="border-t border-border-soft">
              <th scope="row" className="py-2.5 font-medium text-ink-muted">
                {t(NAME[row.measure])}
              </th>
              {hasUsual && <td>{side(row.measure, row.usual)}</td>}
              {hasPrevious && <td>{side(row.measure, row.previous)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[13px] text-pretty text-ink-muted">
        {t("reports.compare.note")}
      </p>
    </ReportFold>
  );
}
