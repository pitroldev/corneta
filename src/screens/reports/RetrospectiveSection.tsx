import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { ChevronRight, Image, Trophy, X } from "lucide-react";
import { m } from "framer-motion";
import { Button, Card, PlatformGlyph } from "../../components/ui";
import { normalizeChatChannel } from "../../lib/chatChannel";
import { useI18n, type I18n } from "../../lib/i18n";
import { presetOf } from "../../lib/platforms";
import {
  featuredYear,
  periodsOf,
  retrospective,
  type Period,
  type Retrospective,
} from "../../lib/retrospective";
import {
  drawRetrospective,
  type RetrospectivePoster,
} from "../../lib/retrospectivePoster";
import { useStore } from "../../lib/store";
import type { ChatSource, LiveSummary } from "../../lib/types";
import { cn, readableOn } from "../../lib/utils";

const PosterModal = lazy(() =>
  import("./PosterModal").then((module) => ({ default: module.PosterModal })),
);

/** Fewer lives than this tell no story. */
const MIN_LIVES = 3;

/** The handle people know the channel by; an ID says nothing on a poster. */
function channelHandle(sources: readonly ChatSource[]): string {
  for (const source of sources) {
    if (!source.enabled) continue;
    const value = normalizeChatChannel(source.platform, source.value);
    if (/^@?[\p{L}\p{N}._-]{2,24}$/u.test(value) && !/^UC.{22}$/.test(value))
      return `@${value.replace(/^@/, "")}`;
  }
  return "";
}

const periodName = ({ year, month }: Period, fmt: I18n["fmt"]) =>
  month === undefined ? String(year) : fmt.month(month);

/** A year is counted in lives, a month in hours. */
const barsName = ({ month }: Period) =>
  month === undefined ? "reports.retro.byMonth" : "reports.retro.byDay";

export function RetrospectiveSection({ lives }: { lives: LiveSummary[] }) {
  const { t, fmt } = useI18n();
  const years = useMemo(() => periodsOf(lives), [lives]);
  const featured = useMemo(() => featuredYear(years, Date.now()), [years]);
  const [period, setPeriod] = useState<Period | null>(null);
  const [posting, setPosting] = useState(false);
  const data = useMemo(
    () => (period ? retrospective(lives, period) : null),
    [lives, period],
  );
  const enough = useMemo(
    () => featured && (retrospective(lives, featured)?.lives ?? 0) >= MIN_LIVES,
    [lives, featured],
  );
  if (!featured || !enough) return null;

  if (!period || !data)
    return (
      <button
        type="button"
        onClick={() => setPeriod({ year: featured.year })}
        className="group mb-5 flex w-full items-center gap-4 rounded-xl bg-brass p-5 text-left text-brass-ink pop-brass transition-transform duration-150 hover:-translate-y-0.5"
      >
        <span className="grid size-14 shrink-0 -rotate-6 place-items-center rounded-lg bg-brass-ink text-brass">
          <Trophy className="size-7" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl leading-tight font-extrabold">
            {t(
              featured.finished
                ? "reports.retro.card.done"
                : "reports.retro.card.soFar",
              { year: featured.year },
            )}
          </span>
          <span className="text-sm font-semibold">
            {t("reports.retro.card.body")}
          </span>
        </span>
        <ChevronRight className="size-7 shrink-0 transition-transform group-hover:translate-x-1" />
      </button>
    );

  const months = years.find((entry) => entry.year === period.year)?.months;
  const tab = (key: string, next: Period, active: boolean) => (
    <Button
      key={key}
      size="sm"
      variant={active ? "primary" : "subtle"}
      aria-pressed={active}
      onClick={() => setPeriod(next)}
      className="capitalize"
    >
      {next.month === undefined ? next.year : fmt.month(next.month, "short")}
    </Button>
  );

  return (
    <section
      aria-label={t("reports.retro.label", { period: periodName(period, fmt) })}
      className="mb-8"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-2xl">
          {t("reports.retro.label", { period: periodName(period, fmt) })}
        </h3>
        <Button size="sm" variant="tomato" onClick={() => setPosting(true)}>
          <Image className="size-4" /> {t("reports.retro.image")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="size-8 px-0"
          aria-label={t("reports.retro.close")}
          title={t("reports.retro.close")}
          onClick={() => setPeriod(null)}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {years.map(({ year }) =>
          tab(
            String(year),
            { year },
            period.year === year && period.month === undefined,
          ),
        )}
        <span aria-hidden className="mx-1 h-6 w-0.5 bg-border" />
        {months?.map((month) =>
          tab(
            `m${month}`,
            { year: period.year, month },
            period.month === month,
          ),
        )}
      </div>
      <Numbers
        key={`${period.year}-${period.month}`}
        data={data}
        period={period}
      />
      {posting ? (
        <Suspense fallback={null}>
          <Poster
            data={data}
            period={period}
            onClose={() => setPosting(false)}
          />
        </Suspense>
      ) : null}
    </section>
  );
}

function CardLabel({ children }: { children: string }) {
  return (
    <h4 className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">
      {children}
    </h4>
  );
}

function Numbers({ data, period }: { data: Retrospective; period: Period }) {
  const { t, tp, fmt } = useI18n();
  const { peak, category, platforms } = data;
  const hours = Math.round(data.airSec / 3600);
  const barsLabel = t(barsName(period));
  const strongest = Math.max(1, ...platforms.map((p) => p.viewers));
  const totals: [string, string][] = [];
  if (data.avgViewers != null)
    totals.push([t("reports.stat.avg"), fmt.num(Math.round(data.avgViewers))]);
  if (data.chat) totals.push([t("reports.stat.messages"), fmt.num(data.chat)]);
  if (data.followersGained)
    totals.push([
      t("reports.stat.newFollowers"),
      `${data.followersGained > 0 ? "+" : ""}${fmt.num(data.followersGained)}`,
    ]);
  if (data.subs) totals.push([t("reports.stat.subs"), fmt.num(data.subs)]);

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl bg-brass p-5 text-brass-ink">
        <div className="font-display text-6xl leading-none font-extrabold tabular-nums">
          {fmt.num(data.lives)}
        </div>
        <div className="mt-1 font-bold">
          {tp("reports.retro.lives", data.lives)}
        </div>
        <div className="mt-5 font-display text-4xl leading-none font-extrabold tabular-nums">
          {fmt.num(hours)}
        </div>
        <div className="font-bold">{tp("reports.retro.hours", hours)}</div>
        <div className="mt-3 text-xs font-semibold text-brass-ink/75">
          {t("reports.retro.range", {
            first: fmt.date(data.first),
            last: fmt.date(data.last),
          })}
        </div>
      </div>

      <Card className="flex min-w-0 flex-col sm:col-span-2">
        <CardLabel>{barsLabel}</CardLabel>
        <Bars data={data} period={period} name={barsLabel} />
      </Card>

      <Card>
        <CardLabel>{t("reports.retro.peak")}</CardLabel>
        {peak ? (
          <>
            <div className="font-display text-4xl font-extrabold tabular-nums">
              {fmt.num(peak.viewers)}
            </div>
            <div className="text-sm text-ink-muted">
              {t("reports.retro.peak.at", { day: fmt.day(peak.at) })}
            </div>
          </>
        ) : (
          <NoAudience />
        )}
      </Card>
      <Card className="min-w-0">
        <CardLabel>
          {t(
            category && category.viewers == null
              ? "reports.retro.category.time"
              : "reports.retro.category",
          )}
        </CardLabel>
        {category ? (
          <>
            <div className="truncate font-display text-3xl leading-tight font-extrabold">
              {category.name}
            </div>
            <div className="text-sm text-ink-muted">
              {tp(
                category.viewers == null
                  ? "reports.retro.category.hours"
                  : "reports.retro.category.viewers",
                category.lives,
                {
                  dur: fmt.dur(category.sec),
                  viewers: fmt.num(Math.round(category.viewers ?? 0)),
                },
              )}
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {t("reports.retro.category.none")}
          </p>
        )}
      </Card>
      <Card>
        <CardLabel>{t("reports.retro.platforms")}</CardLabel>
        {platforms.length ? (
          platforms.map((platform) => (
            <div key={platform.id} className="mt-2 flex items-center gap-2">
              <PlatformGlyph id={platform.id} size={20} />
              <div className="h-2.5 flex-1" aria-hidden>
                <m.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(platform.viewers / strongest) * 100}%`,
                  }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full min-w-1 rounded-sm bg-brass"
                />
              </div>
              <b className="text-sm tabular-nums">
                {fmt.num(Math.round(platform.viewers))}
              </b>
            </div>
          ))
        ) : (
          <NoAudience />
        )}
      </Card>

      {totals.length ? (
        <dl className="grid grid-cols-2 gap-3 sm:col-span-3 sm:grid-cols-4">
          {totals.map(([label, value]) => (
            <div
              key={label}
              className="rounded-md border-t-2 border-brass/50 bg-surface px-4 py-3"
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
      ) : null}
    </div>
  );
}

function NoAudience() {
  const { t } = useI18n();
  return (
    <p className="mt-2 text-sm text-ink-muted">
      {t("reports.trends.stat.noAudience")}
    </p>
  );
}

function Bars({
  data,
  period,
  name,
}: {
  data: Retrospective;
  period: Period;
  name: string;
}) {
  const { t, fmt } = useI18n();
  const { bars } = data;
  const byMonth = period.month === undefined;
  const best = Math.max(...bars);
  const label = (index: number) =>
    byMonth ? fmt.month(index) : String(index + 1);
  const value = (index: number) =>
    byMonth ? fmt.num(bars[index]) : fmt.dur(bars[index] * 3600);
  return (
    <div
      role="img"
      aria-label={t("reports.retro.bars.aria", {
        label: name,
        list: bars
          .flatMap((bar, i) => (bar > 0 ? [`${label(i)}: ${value(i)}`] : []))
          .join(", "),
      })}
      className={cn(
        "mt-3 flex min-h-40 flex-1 items-end",
        byMonth ? "gap-2" : "gap-1",
      )}
    >
      {bars.map((bar, i) => (
        <div
          key={i}
          title={bar > 0 ? `${label(i)}: ${value(i)}` : undefined}
          className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
        >
          {byMonth && bar > 0 ? (
            <b className="text-xs tabular-nums">{fmt.num(bar)}</b>
          ) : null}
          <m.div
            initial={{ height: 0 }}
            animate={{ height: bar > 0 ? (bar / best) * 112 : 2 }}
            transition={{ delay: i * 0.02, duration: 0.45, ease: "easeOut" }}
            className={cn(
              "w-full rounded-t",
              bar === 0
                ? "bg-surface-3"
                : bar === best
                  ? "bg-tomato"
                  : "bg-brass",
            )}
          />
          <span className="h-4 text-[10px] font-bold uppercase text-ink-faint">
            {byMonth
              ? fmt.month(i, "narrow")
              : i % 5 === 0
                ? String(i + 1)
                : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

function Poster({
  data,
  period,
  onClose,
}: {
  data: Retrospective;
  period: Period;
  onClose: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const sources = useStore((s) => s.config?.settings.chatSources);
  const name = periodName(period, fmt);
  const poster = useMemo<RetrospectivePoster>(() => {
    const hours = Math.round(data.airSec / 3600);
    const { category, peak } = data;
    return {
      channel: channelHandle(sources ?? []),
      title: [
        t("reports.retro.poster.title.period", { period: name }),
        t("reports.retro.poster.title.live"),
      ],
      stats: [
        {
          value: fmt.num(data.lives),
          label: tp("reports.retro.lives", data.lives),
        },
        { value: fmt.num(hours), label: tp("reports.retro.hours", hours) },
        ...(peak
          ? [
              {
                value: fmt.num(peak.viewers),
                label: t("reports.retro.poster.peak"),
              },
            ]
          : []),
      ],
      bars: data.bars,
      barsLabel: t(barsName(period)),
      best: category
        ? {
            label: t(
              category.viewers == null
                ? "reports.retro.category.time"
                : "reports.retro.category",
            ),
            name: category.name,
          }
        : undefined,
      platforms: data.platforms.map(({ id }) => {
        const preset = presetOf(id);
        return {
          color: preset.color,
          ink: readableOn(preset.color),
          icon: preset.icon,
        };
      }),
      footer: t("reports.recap.footer"),
    };
  }, [data, fmt, name, period, sources, t, tp]);
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => drawRetrospective(context, poster),
    [poster],
  );
  return (
    <PosterModal
      name={t("reports.retro.label", { period: name })}
      heading={t("reports.retro.poster.heading")}
      description={t("reports.retro.poster.description")}
      preview={t("reports.retro.poster.preview", { period: name })}
      file={`${t("reports.retro.poster.file")}-${period.year}${
        period.month === undefined
          ? ""
          : `-${String(period.month + 1).padStart(2, "0")}`
      }.png`}
      draw={draw}
      onClose={onClose}
    />
  );
}
