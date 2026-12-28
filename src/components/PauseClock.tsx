import { pauseTime } from "../lib/livePause";
import { usePageClock } from "../lib/useNow";
import { cn } from "../lib/utils";
import { usePause } from "./pauseSession";

/** How long the pause has been going on. */
export function PauseClock({
  className,
  long,
}: {
  className?: string;
  /** Smaller letters for when the hours join in. */
  long?: string;
}) {
  const since = usePause((s) => s.since);
  const now = usePageClock(since !== null);
  const time = pauseTime(since === null ? 0 : now - since);
  return (
    <span
      className={cn(
        "font-display font-extrabold tabular-nums",
        className,
        time.length > "00:00".length && long,
      )}
    >
      {time}
    </span>
  );
}
