import { onPageClock } from "../lib/pageClock";
import { usePageClock } from "../lib/useNow";
import { fmtUptime } from "../lib/utils";

export function LiveUptime({ startedAt }: { startedAt?: number | null }) {
  const now = usePageClock(!!startedAt);
  const ms = startedAt ? now - onPageClock(startedAt) : 0;
  return fmtUptime(Math.max(0, ms) / 1000);
}
