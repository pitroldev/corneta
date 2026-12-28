import { memo } from "react";
import { useI18n } from "../../lib/i18n";
import { dayWords, lasted } from "../../lib/liveDays";
import { liveFigures } from "../../lib/liveFigures";
import {
  liveDurationSec,
  liveName,
  liveSubs,
  type LiveRow,
  type UsualLive,
} from "../../lib/lives";
import type { SessionSummary } from "../../lib/types";
import { Figure } from "./Figure";
import { LivePlatforms } from "./LivePlatforms";
import { NamePending } from "./LiveRows";
import { Spark } from "./Spark";

/** The live everyone comes here for: its name first, then what it got. */
export const LatestLive = memo(function LatestLive({
  row: { id, startedAt, report, live },
  summary,
  usual,
  onAir,
  named,
  now,
  onSelect,
}: {
  row: LiveRow;
  /** Undefined while it is being read, null when it cannot be. */
  summary: SessionSummary | null | undefined;
  usual: UsualLive;
  /** It is still running. */
  onAir: boolean;
  /** False while the names of the lives are being read. */
  named: boolean;
  now: number;
  onSelect: (id: string) => void;
}) {
  const { t, tp, fmt, locale } = useI18n();
  const name = liveName(live, startedAt, now, { t, locale });
  const game = live?.categories?.[0]?.name;
  const time = fmt.time(startedAt);
  const facts = onAir
    ? [t("reports.list.onAir", { time })]
    : [
        `${dayWords(startedAt, now, locale)}, ${time}`,
        lasted(report?.durationSec ?? liveDurationSec(live!), fmt),
      ];
  if (game && game !== name) facts.push(game);
  if (report?.hasVideo && !onAir) facts.push(t("reports.row.hasVideo"));

  const numbers = liveFigures(
    {
      peak: live?.viewers?.peak ?? summary?.peakViewers,
      avg: live?.viewers?.avg ?? summary?.avgViewers,
      chat: live?.chat || summary?.chatTotal,
      followers: live?.followersGained,
      subs: live && liveSubs(live),
    },
    { t, tp, fmt },
    usual,
  );
  const figures = [
    numbers.peak,
    numbers.avg,
    numbers.chat,
    numbers.followers ?? numbers.subs,
  ].filter((figure) => figure !== null);

  return (
    <button
      type="button"
      data-session={id}
      onClick={() => onSelect(id)}
      className="flex w-full items-center gap-5 rounded-lg bg-surface p-5 text-left transition-colors hover:bg-surface-2"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-muted">
          {onAir && <span className="size-2 shrink-0 rounded-full bg-live" />}
          <span className="block min-w-0 first-letter:uppercase">
            {facts.join(" · ")}
          </span>
        </span>
        {/* The clamp clips; the padding keeps accents on capitals and the tail of a "j" inside. */}
        <span className="-ml-1 line-clamp-2 pt-1.5 pl-1 font-display text-[28px] font-extrabold leading-[1.05] text-pretty wrap-anywhere">
          {named ? name : <NamePending />}
        </span>
        {figures.length > 0 ? (
          <span className="mt-5 flex flex-wrap gap-x-9 gap-y-4">
            {figures.map((figure) => (
              <Figure key={figure.label} {...figure} />
            ))}
          </span>
        ) : live || summary !== undefined ? (
          <span className="mt-5 block text-sm text-ink-muted">
            {t(
              onAir
                ? "reports.list.onAir.wait"
                : live || summary
                  ? "reports.list.noData"
                  : "reports.detail.error.read",
            )}
          </span>
        ) : (
          <span className="mt-5 flex h-[52px] gap-9" aria-hidden>
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className="h-10 w-20 animate-pulse rounded bg-surface-2"
              />
            ))}
          </span>
        )}
      </span>
      <span className="flex w-[150px] shrink-0 flex-col items-end gap-4">
        <LivePlatforms
          platforms={(report ?? live)!.platforms}
          size={24}
          className="flex-wrap justify-end"
        />
        <Spark values={live?.viewers?.curve} width={150} height={58} />
      </span>
    </button>
  );
});
