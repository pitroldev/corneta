import type { I18n } from "./i18n";
import { percentFrom, type UsualLive } from "./lives";

export interface FigureValue {
  value: string;
  label: string;
  /** Percent past what is usual on the channel. Only a gain shows: a drop is never the headline. */
  above?: number | null;
}

/** What a live got; a number nobody measured is absent. */
interface LiveNumbers {
  peak?: number | null;
  avg?: number | null;
  chat?: number | null;
  followers?: number | null;
  /** Counted from alerts, so nobody who left was taken off. */
  onlyNewFollowers?: boolean;
  subs?: number;
}

/** The numbers of a live in words. Each screen picks the ones it shows and their order. */
export function liveFigures(
  { peak, avg, chat, followers, onlyNewFollowers, subs }: LiveNumbers,
  { t, tp, fmt }: Pick<I18n, "t" | "tp" | "fmt">,
  usual?: UsualLive,
): Record<"peak" | "avg" | "chat" | "followers" | "subs", FigureValue | null> {
  return {
    peak:
      peak == null
        ? null
        : {
            value: fmt.num(peak),
            label: t("reports.figure.peak"),
            above: percentFrom(peak, usual?.peak),
          },
    avg:
      avg == null
        ? null
        : {
            value: fmt.num(Math.round(avg)),
            label: t("reports.figure.avg"),
            above: percentFrom(avg, usual?.avg),
          },
    chat: chat
      ? { value: fmt.num(chat), label: tp("reports.figure.messages", chat) }
      : null,
    followers: followers
      ? {
          value: `${followers > 0 ? "+" : ""}${fmt.num(followers)}`,
          label: tp(
            onlyNewFollowers
              ? "reports.figure.newFollowers"
              : "reports.figure.followers",
            Math.abs(followers),
          ),
        }
      : null,
    subs: subs
      ? { value: fmt.num(subs), label: tp("reports.figure.subs", subs) }
      : null,
  };
}
