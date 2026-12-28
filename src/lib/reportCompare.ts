import { liveDurationSec, percentFrom, type UsualLive } from "./lives";
import type { LiveSummary } from "./types";

type Measure = keyof UsualLive;

export interface Compared {
  measure: Measure;
  /** Each side is null when it never had this number. */
  usual: { value: number; pct: number } | null;
  previous: { value: number; pct: number } | null;
}

const MEASURES: Measure[] = ["peak", "avg", "chat", "durationSec"];

/** A live next to what is usual on the channel and to the one before it; only what both sides measured. */
export function compareLive(
  live: UsualLive,
  usual: UsualLive,
  previous: LiveSummary | undefined,
): Compared[] {
  const before: Partial<UsualLive> = previous
    ? {
        peak: previous.viewers?.peak,
        avg: previous.viewers?.avg,
        chat: previous.chat,
        durationSec: liveDurationSec(previous),
      }
    : {};
  return MEASURES.flatMap((measure) => {
    const against = (value: number | null | undefined) => {
      const pct = percentFrom(live[measure], value);
      return pct === null ? null : { value: value!, pct };
    };
    const row = {
      measure,
      usual: against(usual[measure]),
      previous: against(before[measure]),
    };
    return row.usual || row.previous ? [row] : [];
  });
}
