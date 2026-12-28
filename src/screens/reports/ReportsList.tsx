import { useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  FileSpreadsheet,
  Search,
  X,
} from "lucide-react";
import { LeavingNotice } from "../../components/LeavingNotice";
import { NoticeLine } from "../../components/NoticeLine";
import { Button, EmptyState, IconButton, Input } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import {
  liveRows,
  liveTitles,
  livesBefore,
  matchesSearch,
  searchText,
  usualLive,
  type LiveRow,
} from "../../lib/lives";
import type { ReportLibraryCache } from "../../lib/reportLibraryCache";
import type { LiveSummary, SessionMeta, SessionSummary } from "../../lib/types";
import { cn } from "../../lib/utils";
import { HistoryMenu } from "./HistoryMenu";
import { LatestLive } from "./LatestLive";
import { LiveListRow } from "./LiveRows";
import { ReportsTrendsSection } from "./ReportsTrendsSection";
import { RetrospectiveSection } from "./RetrospectiveSection";
import { useHistoryCsv } from "./useHistoryCsv";

/** Lives added to the list at a time. */
const PAGE = 40;
/** Fewer lives than this show no pace. */
const MIN_PACE = 3;

/** What the person was looking at, kept while they read a report. */
export interface ListView {
  query: string;
  shown: number;
}
export const FIRST_VIEW: ListView = { query: "", shown: PAGE };

export function ReportsList({
  cache,
  sessions: allSessions,
  lives,
  onAir,
  summaries,
  error,
  view: { query, shown },
  onView,
  onRetry,
  onSelect,
  onPin,
  onDelete,
}: {
  cache: ReportLibraryCache;
  sessions: SessionMeta[] | null;
  /** Every live ever made here; null until the first read finishes. */
  lives: LiveSummary[] | null;
  /** The live that is still running. */
  onAir: string | null;
  /** Absent means pending and null means unreadable. */
  summaries: Record<string, SessionSummary | null>;
  error: boolean;
  view: ListView;
  onView: (view: ListView) => void;
  onRetry: () => void;
  onSelect: (id: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (row: LiveRow, name: string) => void;
}) {
  const { t, tp, fmt, locale } = useI18n();
  const paceId = useId();
  const [pace, setPace] = useState(false);
  const history = useHistoryCsv(cache);
  const { rows, now } = useMemo(
    () => ({
      rows: allSessions ? liveRows(allSessions, lives ?? []) : null,
      now: Date.now(),
    }),
    [allSessions, lives],
  );
  const typed = query.trim();
  const searching = typed !== "";
  const words = useMemo(
    () =>
      searching && rows ? rows.map((row) => searchText(row, now, locale)) : [],
    [searching, rows, now, locale],
  );
  const found = useMemo(
    () =>
      typed && rows
        ? rows.filter((_, i) => matchesSearch(words[i], typed))
        : rows,
    [rows, words, typed],
  );
  const reports = useMemo(
    () => found?.flatMap((row) => row.report ?? []) ?? [],
    [found],
  );
  const titles = useMemo(() => liveTitles(lives ?? []), [lives]);
  const usual = useMemo(
    () => usualLive(livesBefore(lives ?? [], rows?.[0]?.startedAt ?? 0)),
    [lives, rows],
  );

  const newest = rows?.[0];
  const latest = newest?.report && found?.[0] === newest ? newest : undefined;
  const others = found?.slice(latest ? 1 : 0) ?? [];
  const hasPace = reports.filter(({ id }) => summaries[id]).length >= MIN_PACE;
  const since = others.length
    ? tp("reports.list.count", others.length, {
        count: fmt.num(others.length),
        since: fmt.date(others[others.length - 1].startedAt),
      })
    : null;
  const heading = !typed
    ? latest && others.length
      ? t("reports.list.before")
      : since
    : latest
      ? t(others.length ? "reports.list.others" : "reports.list.onlyThis")
      : others.length
        ? tp("reports.list.found", others.length, {
            count: fmt.num(others.length),
          })
        : t("reports.list.noMatches");

  return (
    <div className="relative mx-auto max-w-5xl">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-3xl">{t("reports.list.title")}</h2>
        {rows && rows.length > 0 && (
          <span className="relative w-64">
            <Search
              className="pointer-events-none absolute left-3 top-3 size-4 text-ink-faint"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) =>
                onView({ query: event.target.value, shown: PAGE })
              }
              onKeyDown={(event) => {
                if (event.key !== "Escape" || !query) return;
                event.preventDefault();
                onView(FIRST_VIEW);
              }}
              placeholder={t("reports.list.search")}
              aria-label={t("reports.list.search.label")}
              className="pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <IconButton
                label={t("reports.list.search.clear")}
                onClick={(event) => {
                  event.currentTarget.parentElement
                    ?.querySelector("input")
                    ?.focus();
                  onView(FIRST_VIEW);
                }}
                className="absolute right-1 top-1 size-8"
              >
                <X className="size-4" />
              </IconButton>
            )}
          </span>
        )}
        <HistoryMenu
          sessions={reports}
          busy={history.progress !== null}
          onDownload={() => void history.run(reports)}
        />
      </div>

      {history.progress && (
        <NoticeLine
          tone="brass"
          icon={FileSpreadsheet}
          title={t("reports.history.busy")}
          className="mt-3"
          actions={
            history.progress.done < history.progress.total && (
              <Button variant="ghost" size="sm" onClick={history.cancel}>
                {t("reports.history.stop")}
              </Button>
            )
          }
        >
          <span className="tabular-nums" aria-hidden>
            {t("reports.history.progress", history.progress)}
          </span>
        </NoticeLine>
      )}
      <LeavingNotice
        className="mt-3"
        sessions={allSessions}
        titles={titles}
        onKept={onRetry}
      />

      {error ? (
        <NoticeLine
          tone="bad"
          icon={AlertTriangle}
          title={`${t("reports.list.error.title")}.`}
          className="mt-5"
          actions={
            <Button size="sm" onClick={onRetry}>
              {t("reports.error.retry")}
            </Button>
          }
        >
          {t("reports.list.error.body")}
        </NoticeLine>
      ) : !found ? (
        <ListSkeleton />
      ) : !rows?.length ? (
        <div className="mt-5">
          <EmptyState title={t("reports.list.empty.title")}>
            {t("reports.list.empty.body")}
          </EmptyState>
        </div>
      ) : (
        <>
          {latest && (
            <div className="mt-5">
              <LatestLive
                row={latest}
                summary={summaries[latest.id]}
                usual={usual}
                onAir={latest.id === onAir}
                named={lives !== null}
                now={now}
                onSelect={onSelect}
              />
            </div>
          )}
          {!typed && lives && <RetrospectiveSection lives={lives} />}
          <p className="sr-only" role="status">
            {typed &&
              (found.length
                ? tp("reports.list.found", found.length, {
                    count: fmt.num(found.length),
                  })
                : t("reports.list.noMatches"))}
          </p>
          {(others.length > 0 || hasPace || typed) && (
            <div className="mt-7 flex min-h-8 items-center gap-3">
              <h3 className="text-xl">{heading}</h3>
              {latest && since && (
                <span className="text-[13px] text-ink-muted">{since}</span>
              )}
              {hasPace && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={pace}
                  aria-controls={pace ? paceId : undefined}
                  onClick={() => setPace(!pace)}
                  className="ml-auto"
                >
                  {t("reports.list.pace")}
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform",
                      pace && "rotate-180",
                    )}
                    aria-hidden
                  />
                </Button>
              )}
            </div>
          )}
          {pace && hasPace && (
            <ReportsTrendsSection
              id={paceId}
              sessions={reports}
              summaries={summaries}
              onSelect={onSelect}
            />
          )}
          {typed && !found.length && (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
              <p>{t("reports.list.noMatches.body")}</p>
              <Button size="sm" onClick={() => onView(FIRST_VIEW)}>
                {t("reports.list.search.clear")}
              </Button>
            </div>
          )}
          {others.length > 0 && (
            <ul className="mt-3 divide-y divide-border-soft rounded-lg bg-surface">
              {others.slice(0, shown).map((row) => (
                <LiveListRow
                  key={row.id}
                  row={row}
                  summary={summaries[row.id]}
                  named={lives !== null}
                  now={now}
                  onSelect={onSelect}
                  onPin={onPin}
                  onDelete={row.id === onAir ? undefined : onDelete}
                />
              ))}
            </ul>
          )}
          {others.length > shown && (
            <Button
              className="mt-3 w-full"
              onClick={() => onView({ query, shown: shown + PAGE })}
            >
              {t("reports.list.more")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-5 animate-pulse" aria-hidden>
      <div className="h-[164px] rounded-lg bg-surface" />
      <div className="mt-7 h-8 w-40 rounded bg-surface" />
      <div className="mt-3 h-[288px] rounded-lg bg-surface" />
    </div>
  );
}
