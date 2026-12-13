import { useNow } from "../lib/useNow";
import { fmtUptime } from "../lib/utils";

export function LiveUptime({ startedAt }: { startedAt?: number | null }) {
  const now = useNow(!!startedAt);
  return fmtUptime(startedAt ? Math.max(0, now - startedAt) / 1000 : 0);
}
