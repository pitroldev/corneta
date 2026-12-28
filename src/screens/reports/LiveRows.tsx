import { memo, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Pin, Trash2 } from "lucide-react";
import { Button, IconButton } from "../../components/ui";
import { audienceCurve } from "../../lib/audienceCurve";
import { useI18n } from "../../lib/i18n";
import { lasted, shortDay } from "../../lib/liveDays";
import { liveFigures } from "../../lib/liveFigures";
import {
  liveDurationSec,
  liveName,
  liveSubs,
  type LiveRow,
} from "../../lib/lives";
import type { LiveSummary, SessionSummary } from "../../lib/types";
import { useConfirm } from "../../lib/useConfirm";
import { cn } from "../../lib/utils";
import { AudienceChart } from "./AudienceChart";
import { Figure } from "./Figure";
import { LivePlatforms } from "./LivePlatforms";
import { Spark } from "./Spark";

/** One live of the past: its report when there is one, or the summary that outlives it. */
export const LiveListRow = memo(function LiveListRow({
  row: { id, startedAt, report, live },
  summary,
  named,
  now,
  onSelect,
  onPin,
  onDelete,
}: {
  row: LiveRow;
  summary?: SessionSummary | null;
  /** False while the names of the lives are being read. */
  named: boolean;
  now: number;
  onSelect: (id: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const { t, fmt, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const name = liveName(live, startedAt, now, { t, locale });
  const game = live?.categories?.[0]?.name;
  const peak = live?.viewers?.peak ?? summary?.peakViewers;
  const pinned = report?.pinned ?? false;
  const facts = [
    game !== name && game,
    lasted(report?.durationSec ?? liveDurationSec(live!), fmt),
    report?.hasVideo && t("reports.row.hasVideo"),
    !report && t("reports.row.summaryOnly"),
  ];
  const Chevron = report ? ChevronRight : ChevronDown;

  return (
    <li className="group/row relative [contain-intrinsic-size:auto_72px] [content-visibility:auto]">
      <button
        type="button"
        data-session={id}
        aria-expanded={report ? undefined : open}
        onClick={() => (report ? onSelect(id) : setOpen(!open))}
        className={cn(
          // The row clips what leaves it, so the ring goes inside.
          "flex h-[72px] w-full items-center gap-4 px-4 text-left transition-colors hover:bg-surface-2 focus-visible:-outline-offset-3!",
          "group-first/row:rounded-t-lg",
          !open && "group-last/row:rounded-b-lg",
        )}
      >
        <span className="w-16 shrink-0 text-[13px] leading-tight tabular-nums text-ink-muted">
          <b className="block text-sm text-ink">
            {shortDay(startedAt, now, locale)}
          </b>
          {fmt.time(startedAt)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="-ml-0.5 block truncate pl-0.5 text-[15px] font-bold">
            {named ? name : <NamePending />}
          </span>
          <span className="mt-1 flex items-center gap-2.5 text-[13px] text-ink-muted">
            <LivePlatforms
              platforms={(report ?? live)!.platforms}
              size={16}
              className="[&>div]:shadow-none"
            />
            <span className="min-w-0 truncate">
              {facts.filter(Boolean).join(" · ")}
              {report?.leaving && !pinned && (
                <span className="font-semibold text-warn">
                  {" · "}
                  {t(
                    report.leaving === "space"
                      ? "reports.row.leaving.space"
                      : "reports.row.leaving",
                  )}
                </span>
              )}
            </span>
          </span>
        </span>
        <Spark values={live?.viewers?.curve} width={96} height={26} />
        <span className="w-14 shrink-0 text-right font-display text-xl font-extrabold tabular-nums">
          <span aria-hidden>{peak == null ? "—" : fmt.num(peak)}</span>
          <span className="sr-only">
            {peak == null
              ? t("reports.row.noAudience")
              : t("reports.row.peak", { count: fmt.num(peak) })}
          </span>
        </span>
        <span className="flex w-14 shrink-0 justify-end">
          <Chevron
            className={cn(
              "size-5 text-ink-faint transition-transform",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      {report && (
        <IconButton
          label={t(pinned ? "reports.pin.undo" : "reports.pin.keep")}
          aria-pressed={pinned}
          onClick={() => onPin(id, !pinned)}
          className={cn(
            "absolute right-11 top-5 size-8",
            !pinned &&
              "opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100",
          )}
        >
          <Pin className={cn("size-4", pinned && "fill-current text-brass")} />
        </IconButton>
      )}
      {!report && open && (
        <SummaryPanel live={live!} onDelete={() => onDelete(id)} />
      )}
    </li>
  );
});

/** Keeps the place of a name, so the day does not flash there first. */
export const NamePending = () => (
  <span
    className="inline-block h-[0.8em] w-56 max-w-full animate-pulse rounded bg-surface-3"
    aria-hidden
  />
);

/** What is left of a live whose report is gone. */
function SummaryPanel({
  live,
  onDelete,
}: {
  live: LiveSummary;
  onDelete: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const { viewers, startedAt, endedAt } = live;
  const remove = useConfirm();
  const curve = useMemo(() => {
    const points = viewers?.curve ?? [];
    const step = (endedAt - startedAt) / Math.max(1, points.length);
    return audienceCurve({
      startedAt,
      endedAt,
      samples: points.map((total, i) => ({
        t: startedAt + (i + 0.5) * step,
        total,
      })),
    });
  }, [viewers, startedAt, endedAt]);
  const [place, setPlace] = useState(curve.peakAt);
  const numbers = liveFigures(
    {
      peak: viewers?.peak,
      avg: viewers?.avg,
      chat: live.chat,
      followers: live.followersGained,
      subs: liveSubs(live),
    },
    { t, tp, fmt },
  );
  const figures = Object.values(numbers).filter((figure) => figure !== null);
  return (
    <div className="border-t border-border-soft p-4">
      {figures.length ? (
        <div className="flex flex-wrap gap-x-9 gap-y-4">
          {figures.map((figure) => (
            <Figure key={figure.label} {...figure} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">{t("reports.summary.empty")}</p>
      )}
      {curve.measured.length > 1 && (
        <div className="mt-6">
          <AudienceChart
            curve={curve}
            height={120}
            place={place}
            onPlace={setPlace}
          />
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-[13px] text-ink-muted">
          {t("reports.summary.note")}
        </p>
        <Button
          variant={remove.armed ? "danger" : "ghost"}
          size="sm"
          className="shrink-0"
          onClick={() => remove.confirm() && onDelete()}
        >
          <Trash2 className="size-4" />
          {t(
            remove.armed
              ? "reports.detail.delete.confirm"
              : "reports.summary.delete",
          )}
        </Button>
      </div>
    </div>
  );
}
