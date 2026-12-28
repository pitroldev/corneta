import type { ReactNode } from "react";
import { bold, type I18n } from "../../lib/i18n";
import type { DroppedLiveInfo } from "../../lib/types";

/** When the live fell and who still waits for it. */
export function droppedText(
  { droppedAt, viewers }: DroppedLiveInfo,
  { t, tp, fmt }: Pick<I18n, "t" | "tp" | "fmt">,
): ReactNode {
  const minutes = Math.floor((Date.now() - droppedAt) / 60_000);
  const ago =
    minutes < 1
      ? t("golive.dropped.justNow")
      : tp("golive.dropped.minutes", minutes);
  return viewers
    ? bold(
        t,
        viewers === 1
          ? "golive.dropped.waiting.one"
          : "golive.dropped.waiting.other",
        { ago, count: fmt.num(viewers) },
      )
    : `${ago}.`;
}
