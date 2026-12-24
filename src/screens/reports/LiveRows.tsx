import { memo, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  HardDrive,
  MessageSquare,
  Pin,
  PinOff,
  Play,
} from "lucide-react";
import { LineChart } from "../../components/LineChart";
import { PlatformGlyph } from "../../components/ui";
import { Tooltip } from "../../components/Tooltip";
import { useI18n } from "../../lib/i18n";
import { liveDurationSec, liveSubs, type LiveRow } from "../../lib/lives";
import type { LiveSummary, SessionSummary } from "../../lib/types";
import { cn } from "../../lib/utils";
import { DeleteButton } from "./ReportPrimitives";

export function RowChip({
  tone = "muted",
  icon: Icon,
  title,
  children,
}: {
  tone?: "ok" | "warn" | "brass" | "muted";
  icon: typeof Pin;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-bold",
        tone === "ok"
          ? "bg-ok/15 text-ok"
          : tone === "warn"
            ? "bg-warn/15 text-warn"
            : tone === "brass"
              ? "bg-brass/15 text-brass"
              : "bg-surface-3 text-ink-muted",
      )}
    >
      <Icon className="size-3" aria-hidden /> {children}
    </span>
  );
}

export function PinButton({
  pinned,
  onPin,
}: {
  pinned: boolean;
  onPin: (pinned: boolean) => void;
}) {
  const { t } = useI18n();
  const label = t(pinned ? "reports.pin.undo" : "reports.pin.keep");
  const Icon = pinned ? PinOff : Pin;
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-pressed={pinned}
        aria-label={label}
        onClick={() => onPin(!pinned)}
        className={cn(
          "grid w-11 shrink-0 place-items-center border-l border-border-soft transition-colors hover:bg-surface-2",
          pinned ? "text-ok" : "text-ink-faint hover:text-brass",
        )}
      >
        <Icon className="size-4" />
      </button>
    </Tooltip>
  );
}

/** One live of the archive: its report when there is one, or the summary that outlives it. */
export const LiveRowCard = memo(function LiveRowCard({
  row,
  summary,
  baselineAvgViewers,
  onSelect,
  onPin,
  onDelete,
}: {
  row: LiveRow;
  summary?: SessionSummary | null;
  baselineAvgViewers: number | null;
  onSelect: (id: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
}) {
  const { t, tp, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const { report, live } = row;
  const viewers = live?.viewers;
  const avgViewers = summary?.avgViewers ?? viewers?.avg ?? null;
  const peakViewers = summary?.peakViewers ?? viewers?.peak ?? null;
  const chatTotal = summary?.chatTotal ?? (live?.chat || null);
  const deltaPct =
    avgViewers != null && baselineAvgViewers != null && baselineAvgViewers > 0
      ? Math.round(
          ((avgViewers - baselineAvgViewers) / baselineAvgViewers) * 100,
        )
      : null;
  const markersCount = summary?.markersCount ?? 0;
  const platforms = (report ?? live)!.platforms;
  const onAir = t("reports.row.onAir", {
    dur: fmt.dur(report?.durationSec ?? liveDurationSec(live!)),
  });
  const pinned = report?.pinned ?? false;
  const Chevron = report || !open ? ChevronRight : ChevronDown;

  return (
    <div
      className={cn(
        "defer-card overflow-hidden rounded-lg border-2 border-l-4 border-border bg-surface transition-colors hover:border-brass",
        deltaPct != null && deltaPct >= 10
          ? "border-l-ok"
          : deltaPct != null && deltaPct <= -15
            ? "border-l-warn"
            : "border-l-border",
      )}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          data-session={row.id}
          aria-expanded={report ? undefined : open}
          onClick={() => (report ? onSelect(row.id) : setOpen(!open))}
          className="group flex min-w-0 flex-1 flex-wrap items-center gap-4 px-4 py-3 text-left"
        >
          <span className="flex w-24 shrink-0 flex-col">
            <span className="font-display text-lg font-extrabold leading-none">
              {fmt.date(row.startedAt)}
            </span>
            <span className="text-[11px] font-semibold text-ink-faint">
              {fmt.time(row.startedAt)}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
            <span className="truncate text-sm font-bold">
              {live?.title ?? onAir}
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              {platforms.map((platform) => (
                <PlatformGlyph
                  key={platform.id}
                  id={platform.platformId}
                  size={18}
                />
              ))}
              <span className="ml-1 text-xs text-ink-faint">
                {live?.title
                  ? [live.categories?.[0]?.name, onAir]
                      .filter(Boolean)
                      .join(" · ")
                  : platforms.map((platform) => platform.name).join(", ")}
              </span>
              {report?.hasVideo ? (
                <RowChip
                  tone="brass"
                  icon={Play}
                  title={t("reports.row.hasVideo.title")}
                >
                  {t("reports.row.hasVideo")}
                  {markersCount > 0
                    ? ` · ${tp("reports.list.moments", markersCount, {
                        count: fmt.num(markersCount),
                      })}`
                    : null}
                </RowChip>
              ) : null}
              {pinned ? (
                <RowChip tone="ok" icon={Pin} title={t("reports.pin.title")}>
                  {t("reports.pin.chip")}
                </RowChip>
              ) : report?.leaving ? (
                <RowChip tone="warn" icon={HardDrive}>
                  {t(
                    report.leaving === "space"
                      ? "reports.row.leaving.space"
                      : "reports.row.leaving",
                  )}
                </RowChip>
              ) : !report ? (
                <RowChip
                  icon={FileText}
                  title={t("reports.row.summaryOnly.title")}
                >
                  {t("reports.row.summaryOnly")}
                </RowChip>
              ) : null}
            </span>
          </span>
          {peakViewers != null || chatTotal != null ? (
            <span className="hidden shrink-0 items-center gap-3 text-xs text-ink-muted sm:flex">
              {deltaPct != null ? (
                <span
                  title={t("reports.list.deltaHint")}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums",
                    deltaPct > 0
                      ? "bg-ok/15 text-ok"
                      : deltaPct < 0
                        ? "bg-warn/15 text-warn"
                        : "bg-surface-3 text-ink-muted",
                  )}
                >
                  {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                </span>
              ) : null}
              {peakViewers != null ? (
                <span
                  className="flex items-center gap-1"
                  title={t("reports.row.peakViewers.title")}
                >
                  <Eye className="size-3.5" />
                  <span className="tabular-nums">{fmt.num(peakViewers)}</span>
                </span>
              ) : null}
              {chatTotal != null ? (
                <span
                  className="flex items-center gap-1"
                  title={t("reports.row.chat.title")}
                >
                  <MessageSquare className="size-3.5" />
                  <span className="tabular-nums">{fmt.num(chatTotal)}</span>
                </span>
              ) : null}
            </span>
          ) : null}
          <Chevron className="size-5 text-ink-faint transition-transform group-hover:text-brass" />
        </button>
        {report ? (
          <PinButton pinned={pinned} onPin={(on) => onPin(row.id, on)} />
        ) : null}
      </div>
      {!report && open ? (
        <SummaryPanel live={live!} onDelete={() => onDelete(row.id)} />
      ) : null}
    </div>
  );
});

function SummaryPanel({
  live,
  onDelete,
}: {
  live: LiveSummary;
  onDelete: () => void;
}) {
  const { t, fmt } = useI18n();
  const { viewers } = live;
  const subs = liveSubs(live);
  const gained = live.followersGained;
  const stats: [string, string][] = [];
  if (viewers) {
    stats.push([t("reports.stat.peakViewers"), fmt.num(viewers.peak)]);
    stats.push([t("reports.stat.avg"), fmt.num(Math.round(viewers.avg))]);
  }
  if (live.chat) stats.push([t("reports.stat.messages"), fmt.num(live.chat)]);
  if (gained)
    stats.push([
      t("reports.stat.newFollowers"),
      `${gained > 0 ? "+" : ""}${fmt.num(gained)}`,
    ]);
  if (subs) stats.push([t("reports.stat.subs"), fmt.num(subs)]);
  const curve = viewers?.curve ?? [];
  const step = (live.endedAt - live.startedAt) / Math.max(1, curve.length);
  return (
    <div className="border-t border-border-soft bg-surface-2/60 p-4">
      {stats.length ? (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.slice(0, 4).map(([label, value]) => (
            <div
              key={label}
              className="rounded-md border-t-2 border-brass/50 bg-surface px-3 py-2"
            >
              <dt className="truncate text-[11px] font-bold uppercase tracking-wide text-ink-faint">
                {label}
              </dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-ink-muted">{t("reports.summary.empty")}</p>
      )}
      {curve.filter((value) => value != null).length > 1 ? (
        <LineChart
          className="mt-3"
          height={110}
          n={curve.length}
          series={[
            {
              label: t("reports.summary.curve"),
              color: "var(--color-brass)",
              values: curve,
            },
          ]}
          formatValue={(value) => fmt.num(Math.round(value))}
          formatX={(index) => fmt.time(live.startedAt + (index + 0.5) * step)}
        />
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">{t("reports.summary.note")}</p>
        <DeleteButton onDelete={onDelete} />
      </div>
    </div>
  );
}
