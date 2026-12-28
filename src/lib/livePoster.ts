/** What a live says on the picture to post, in the language of the app. */
import { formatTag, type I18n } from "./i18n";
import { lasted, longDay } from "./liveDays";
import { presetOf } from "./platforms";
import type { LivePoster } from "./recap";
import type { Highlight, ReportAnalysis } from "./report";
import type { LiveSummary, SessionData, SessionPlatform } from "./types";

/** In the order they are drawn: the first one that is picked is the large one. */
const FACTS = [
  "peak",
  "chat",
  "air",
  "followers",
  "avg",
  "subs",
  "bits",
  "raids",
] as const;
export type Fact = (typeof FACTS)[number];

export interface LiveFact {
  id: Fact;
  count: number;
}

/** Only what the live has: nobody posts a zero. */
export const factsIn = (
  counts: Partial<Record<Fact, number | null>>,
): LiveFact[] =>
  FACTS.flatMap((id) => {
    const count = counts[id] ?? 0;
    return count > 0 ? [{ id, count }] : [];
  });

export const liveFacts = (
  { meta }: Pick<SessionData, "meta">,
  {
    viewers,
    chat,
    byChannel,
    alerts,
  }: Pick<ReportAnalysis, "viewers" | "chat" | "byChannel" | "alerts">,
): LiveFact[] =>
  factsIn({
    peak: viewers.hasData ? viewers.peak : 0,
    chat: chat.hasData ? chat.total : 0,
    air: meta.durationSec,
    followers: byChannel.followersGained,
    avg: viewers.hasData ? viewers.avg : 0,
    subs: alerts.subs,
    bits: alerts.bits,
    raids: alerts.raids,
  });

/** What the picture starts with: the audience, or the chat of a live nobody counted. */
export const usualFacts = (facts: readonly LiveFact[]): Fact[] => [
  facts.some(({ id }) => id === "peak") ? "peak" : "chat",
  "air",
  "followers",
];

/** The ones a picture rarely needs. */
export const isExtra = (fact: Fact): boolean =>
  FACTS.indexOf(fact) > FACTS.indexOf("followers");

/** In the order the report itself picks its highlights, which it then sorts by time. */
export const bestFirst = (highlights: readonly Highlight[]): Highlight[] =>
  [...highlights].sort(
    (a, b) =>
      Number(b.kind === "chat") - Number(a.kind === "chat") ||
      b.score - a.score,
  );

const gameOf = (live: LiveSummary | null | undefined) =>
  live?.categories?.[0]?.name;

/** What the live was called, else the game, else the day of the week: the date is already below. */
export const titleOf = (
  live: LiveSummary | null | undefined,
  startedAt: number,
  { t, locale }: Pick<I18n, "t" | "locale">,
): string =>
  live?.title?.trim() ||
  gameOf(live) ||
  t("reports.recap.unnamed", {
    day: new Date(startedAt).toLocaleDateString(formatTag(locale), {
      weekday: "long",
    }),
  });

/** Two destinations on the same platform are still one platform. */
function marksOf(platforms: readonly SessionPlatform[]) {
  const marks = platforms.map(({ name, platformId }) => ({
    name,
    icon: presetOf(platformId).icon,
  }));
  return marks.filter(
    ({ name, icon }, i) =>
      marks.findIndex((one) =>
        icon ? one.icon === icon : one.name === name,
      ) === i,
  );
}

export function posterOf(
  {
    startedAt,
    platforms,
    summary,
    title,
    facts,
    moment,
    photo,
  }: {
    startedAt: number;
    platforms: readonly SessionPlatform[];
    summary: LiveSummary | null | undefined;
    title: string;
    facts: readonly LiveFact[];
    moment?: string;
    photo?: LivePoster["photo"];
  },
  { t, tp, fmt, locale }: I18n,
  now = Date.now(),
): LivePoster {
  const day = longDay(startedAt, now, locale);
  const game = gameOf(summary);
  return {
    title,
    when: game && game !== title ? `${day} · ${game}` : day,
    credit: t("reports.recap.credit"),
    platforms: marksOf(platforms),
    facts: facts.map(({ id, count }) => ({
      value:
        id === "air"
          ? lasted(count, fmt)
          : `${id === "followers" ? "+" : ""}${fmt.num(count)}`,
      label: tp(`reports.recap.says.${id}`, count),
    })),
    moment: moment
      ? { heading: t("reports.recap.moment"), text: moment }
      : undefined,
    photo,
  };
}
