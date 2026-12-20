import { useRef, useEffect } from "react";
import { memo, useState } from "react";
import {
  AlertTriangle,
  ChevronRight,
  Eye,
  FolderOpen,
  MessageSquare,
  Play,
  Radio,
  Table2,
} from "lucide-react";
import { api } from "../../lib/api";
import {
  cachedHistoryCells,
  historyCsv,
  type Cell,
} from "../../lib/export/csv";
import { fileStamp, useI18n } from "../../lib/i18n";
import { ReportClient } from "../../lib/reportClient";
import type { ReportLibraryCache } from "../../lib/reportLibraryCache";
import { toast } from "../../lib/toast";
import type { SessionMeta, SessionSummary } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { Button, Card, EmptyState, PlatformGlyph } from "../../components/ui";
import { ReportsTrendsSection } from "./ReportsTrendsSection";

/** Summary states: absent means pending, null means unreadable, otherwise loaded. */
interface ReportsListProps {
  cache: ReportLibraryCache;
  sessions: SessionMeta[] | null;
  summaries: Record<string, SessionSummary | null>;
  error: boolean;
  onRetry: () => void;
  onSelect: (id: string) => void;
}

export function ReportsList({
  cache,
  sessions: allSessions,
  summaries,
  error,
  onRetry,
  onSelect,
}: ReportsListProps) {
  const { t, tp, fmt } = useI18n();
  const [query, setQuery] = useState("");
  const term = query.trim().toLocaleLowerCase();
  const sessions =
    term && allSessions
      ? allSessions.filter((s) =>
          [
            s.mode,
            s.id,
            fmt.date(s.startedAt),
            ...s.platforms.map((p) => p.name),
          ].some((v) => v.toLocaleLowerCase().includes(term)),
        )
      : allSessions;
  const archive = sessions?.slice(1) ?? [];
  const measuredAvgs = (sessions ?? [])
    .map((session) => summaries[session.id]?.avgViewers)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const baselineAvgViewers =
    measuredAvgs.length >= 3
      ? measuredAvgs.reduce((sum, v) => sum + v, 0) / measuredAvgs.length
      : null;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="text-3xl">{t("reports.list.title")}</h2>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            {t("reports.list.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HistoryCsvButton sessions={sessions ?? []} cache={cache} />
          <Button
            variant="subtle"
            size="sm"
            onClick={() => void api.openSessionsDir()}
          >
            <FolderOpen className="size-4" /> {t("reports.list.openFolder")}
          </Button>
        </div>
      </div>

      {!!allSessions?.length && (
        <input
          type="search"
          className="mb-5 h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t("reports.list.search")}
          placeholder={t("reports.list.search")}
        />
      )}
      {error ? (
        <ListError onRetry={onRetry} />
      ) : sessions === null ? (
        <ListSkeleton />
      ) : sessions.length === 0 ? (
        <EmptyState
          title={t(
            term ? "reports.list.noMatches" : "reports.list.empty.title",
          )}
        >
          {term ? null : t("reports.list.empty.body")}
        </EmptyState>
      ) : (
        <div className="space-y-8">
          <FeaturedSession
            meta={sessions[0]}
            summary={summaries[sessions[0].id]}
            onSelect={onSelect}
          />
          <p className="text-sm text-ink-muted">
            {t("reports.history.range", {
              count: sessions.length,
              first: fmt.date(sessions[sessions.length - 1].startedAt),
              last: fmt.date(sessions[0].startedAt),
            })}
          </p>
          <ReportsTrendsSection
            sessions={sessions}
            summaries={summaries}
            onSelect={onSelect}
          />
          {archive.length > 0 ? (
            <section aria-labelledby="reports-archive-heading">
              <div className="mb-3">
                <h3 id="reports-archive-heading" className="text-xl">
                  {t("reports.list.archive")}
                </h3>
                <p className="mt-1 text-xs text-ink-faint">
                  {tp("reports.list.archiveCount", archive.length)}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {archive.map((session) => (
                  <SessionRow
                    key={session.id}
                    meta={session}
                    summary={summaries[session.id]}
                    baselineAvgViewers={baselineAvgViewers}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

function ListError({ onRetry }: { onRetry: () => void }) {
  const t = useI18n().t;
  return (
    <Card className="flex flex-col items-start gap-4 bg-bad/8" role="alert">
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 size-5 shrink-0 text-bad"
          aria-hidden
        />
        <div>
          <h3 className="text-base">{t("reports.list.error.title")}</h3>
          <p className="mt-1 text-sm text-ink-muted">
            {t("reports.list.error.body")}
          </p>
        </div>
      </div>
      <Button size="sm" variant="outline" onClick={onRetry}>
        {t("reports.error.retry")}
      </Button>
    </Card>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-lg bg-surface-2"
        />
      ))}
    </div>
  );
}

const FeaturedSession = memo(function FeaturedSession({
  meta,
  summary,
  onSelect,
}: {
  meta: SessionMeta;
  summary?: SessionSummary | null;
  onSelect: (id: string) => void;
}) {
  const { t, fmt } = useI18n();

  return (
    <section aria-labelledby="reports-latest-heading">
      <button
        type="button"
        data-session={meta.id}
        onClick={() => onSelect(meta.id)}
        className="group relative w-full overflow-hidden rounded-xl bg-surface text-left pop transition-transform duration-150 hover:-translate-y-0.5"
      >
        <div className="grid min-h-64 xl:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)]">
          <div className="relative flex flex-col justify-between overflow-hidden bg-brass p-6 text-brass-ink sm:p-8">
            <Radio
              className="pointer-events-none absolute -right-8 -bottom-10 size-52 rotate-[-12deg] opacity-10"
              strokeWidth={1.2}
              aria-hidden
            />
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-sm bg-brass-ink px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-brass">
                <span className="size-2 rounded-full bg-live" />
                {t("reports.list.latest")}
              </div>
              <h3
                id="reports-latest-heading"
                className="max-w-lg text-4xl leading-[0.95] sm:text-5xl"
              >
                {t("reports.detail.heading", {
                  date: fmt.date(meta.startedAt),
                })}
              </h3>
              <p className="mt-3 text-sm font-semibold text-brass-ink/75">
                {t("reports.row.onAir", { dur: fmt.dur(meta.durationSec) })} ·{" "}
                {fmt.time(meta.startedAt)}
              </p>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {meta.platforms.map((platform) => (
                <span
                  key={platform.id}
                  className="inline-flex items-center gap-2 rounded-md bg-brass-ink/10 px-2.5 py-1.5 text-xs font-bold"
                >
                  <PlatformGlyph id={platform.platformId} size={20} />
                  {platform.name}
                </span>
              ))}
              {meta.hasVideo ? (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-brass-ink px-2.5 py-1.5 text-xs font-bold text-brass">
                  <Play className="size-3.5" /> {t("reports.row.hasVideo")}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-7">
            {summary === undefined ? (
              <div className="space-y-3" aria-hidden>
                <div className="h-9 animate-pulse rounded bg-surface-2" />
                <div className="h-9 animate-pulse rounded bg-surface-2" />
                <div className="h-9 animate-pulse rounded bg-surface-2" />
              </div>
            ) : summary === null ? (
              <p className="text-sm text-ink-muted">
                {t("reports.detail.error.read")}
              </p>
            ) : summary.hasData &&
              (summary.peakViewers != null || summary.chatTotal != null) ? (
              <dl className="divide-y divide-border-soft">
                {summary.peakViewers != null ? (
                  <FeaturedMetric
                    label={t("reports.stat.peakViewers")}
                    value={fmt.num(summary.peakViewers)}
                    size="hero"
                  />
                ) : null}
                {summary.chatTotal != null ? (
                  <FeaturedMetric
                    label={t("reports.stat.messages")}
                    value={fmt.num(summary.chatTotal)}
                  />
                ) : null}
              </dl>
            ) : (
              <p className="text-sm text-ink-muted">
                {t("reports.list.noData")}
              </p>
            )}
            <span className="mt-6 inline-flex items-center justify-end gap-2 font-display text-sm font-extrabold text-brass">
              {t("reports.list.openStory")}
              <ChevronRight className="size-5 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </div>
      </button>
    </section>
  );
});

function FeaturedMetric({
  label,
  value,
  size = "regular",
}: {
  label: string;
  value: string;
  size?: "hero" | "regular";
}) {
  return (
    <div className="flex items-end justify-between gap-4 py-3 first:pt-0">
      <dt className="text-xs font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </dt>
      <dd
        className={cn(
          "font-display font-extrabold tabular-nums",
          size === "hero" ? "text-3xl" : "text-2xl",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

const SessionRow = memo(function SessionRow({
  meta,
  summary,
  baselineAvgViewers,
  onSelect,
}: {
  meta: SessionMeta;
  summary?: SessionSummary | null;
  baselineAvgViewers: number | null;
  onSelect: (id: string) => void;
}) {
  const { t, tp, fmt } = useI18n();
  const deltaPct =
    summary?.avgViewers != null &&
    baselineAvgViewers != null &&
    baselineAvgViewers > 0
      ? Math.round(
          ((summary.avgViewers - baselineAvgViewers) / baselineAvgViewers) *
            100,
        )
      : null;
  const markersCount = summary?.markersCount ?? 0;

  return (
    <button
      data-session={meta.id}
      onClick={() => onSelect(meta.id)}
      className={cn(
        "defer-card group flex flex-wrap items-center gap-4 rounded-lg border-2 border-l-4 border-border bg-surface px-4 py-3 text-left transition-colors hover:border-brass",
        deltaPct != null && deltaPct >= 10
          ? "border-l-ok"
          : deltaPct != null && deltaPct <= -15
            ? "border-l-warn"
            : "border-l-border",
      )}
    >
      <div className="flex w-24 shrink-0 flex-col">
        <span className="font-display text-lg font-extrabold leading-none">
          {fmt.date(meta.startedAt)}
        </span>
        <span className="text-[11px] font-semibold text-ink-faint">
          {fmt.time(meta.startedAt)}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-bold">
          {t("reports.row.onAir", { dur: fmt.dur(meta.durationSec) })}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {meta.platforms.map((platform) => (
            <PlatformGlyph
              key={platform.id}
              id={platform.platformId}
              size={18}
            />
          ))}
          <span className="ml-1 text-xs text-ink-faint">
            {meta.platforms.map((platform) => platform.name).join(", ")}
          </span>
          {meta.hasVideo ? (
            <span
              className="ml-1 flex items-center gap-1 rounded bg-brass/15 px-1.5 py-0.5 text-[11px] font-bold text-brass"
              title={t("reports.row.hasVideo.title")}
            >
              <Play className="size-3" /> {t("reports.row.hasVideo")}
              {markersCount > 0
                ? ` · ${tp("reports.list.moments", markersCount, {
                    count: fmt.num(markersCount),
                  })}`
                : null}
            </span>
          ) : null}
        </div>
      </div>
      {summary?.hasData &&
      (summary.peakViewers != null || summary.chatTotal != null) ? (
        <div className="hidden shrink-0 items-center gap-3 text-xs text-ink-muted sm:flex">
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
          {summary.peakViewers != null ? (
            <span
              className="flex items-center gap-1"
              title={t("reports.row.peakViewers.title")}
            >
              <Eye className="size-3.5" />
              <span className="tabular-nums">
                {fmt.num(summary.peakViewers)}
              </span>
            </span>
          ) : null}
          {summary.chatTotal != null ? (
            <span
              className="flex items-center gap-1"
              title={t("reports.row.chat.title")}
            >
              <MessageSquare className="size-3.5" />
              <span className="tabular-nums">{fmt.num(summary.chatTotal)}</span>
            </span>
          ) : null}
        </div>
      ) : null}
      <ChevronRight className="size-5 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brass" />
    </button>
  );
});

function HistoryCsvButton({
  sessions,
  cache,
}: {
  sessions: SessionMeta[];
  cache: ReportLibraryCache;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const [busy, setBusy] = useState(false);

  const [meter, setMeter] = useState({ done: 0, total: 0 });
  const active = useRef<ReportClient | null>(null);
  useEffect(
    () => () => {
      active.current?.dispose();
      active.current = null;
    },
    [],
  );
  const run = async () => {
    if (active.current) return;
    setBusy(true);
    setMeter({ done: 0, total: sessions.length });
    const worker = (active.current = new ReportClient());
    try {
      const rows: Cell[][] = [];
      let unreadable = 0;
      const snapshot = sessions.slice();
      const summaries = await cache.historySnapshot(snapshot, (ids) =>
        api.sessionRevisions(ids),
      );
      for (const meta of snapshot) {
        if (active.current !== worker) return;
        try {
          let cells = cachedHistoryCells(meta, summaries[meta.id], t);
          if (!cells) {
            const raw = await api.readSessionBytes(meta.id);
            if (active.current !== worker) return;
            cells = await worker.run({
              kind: "historyRow",
              raw,
              locale: i18n.locale,
              meta,
            });
          }
          if (cells) rows.push(cells);
          else unreadable++;
        } catch {
          unreadable++;
        }
        if (active.current === worker)
          setMeter({ done: rows.length + unreadable, total: snapshot.length });
      }
      if (active.current !== worker) return;
      if (!rows.length) {
        toast.error(t("reports.history.error.none"));
        return;
      }
      const saved = await api.saveTextFile({
        name: `${t("reports.file.history")}-${fileStamp(Date.now())}.csv`,
        label: t("reports.download.csv.label"),
        ext: "csv",
        content: historyCsv(rows, i18n),
      });
      if (saved && active.current === worker)
        toast.success(
          unreadable > 0
            ? t("reports.history.ok.some", {
                n: rows.length,
                bad: unreadable,
              })
            : t("reports.history.ok.all", { n: rows.length }),
        );
    } catch (error) {
      if (active.current === worker)
        toast.error(t("reports.history.error.save", { err: errMsg(error) }));
    } finally {
      worker.dispose();
      if (active.current === worker) {
        active.current = null;
        setBusy(false);
      }
    }
  };

  return (
    <>
      <Button
        variant="subtle"
        size="sm"
        disabled={!sessions.length || busy}
        loading={busy}
        onClick={() => void run()}
      >
        <Table2 className="size-4" />
        {busy
          ? t("reports.history.busy") + " " + meter.done + "/" + meter.total
          : t("reports.history.selection", { count: sessions.length })}
      </Button>
      {busy && meter.done < meter.total && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            active.current?.dispose();
            active.current = null;
            setBusy(false);
            toast.info(t("reports.history.stopped"));
          }}
        >
          {t("reports.history.stop")}
        </Button>
      )}
    </>
  );
}
