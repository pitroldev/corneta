import { CounterStepper } from "../../components/CounterStepper";
import { COUNTER_ICONS } from "../../lib/counterIcons";
import { byShortcut } from "../../lib/counters";
import { useCounters } from "../../lib/useCounters";
import { cn } from "../../lib/utils";

/** The numbers viewers see, within reach during the live. */
export function LiveCounters({ big }: { big: boolean }) {
  const shown = useCounters().filter((counter) => counter.shown);
  if (!shown.length) return null;
  return (
    <ul
      className={cn(
        "shrink-0 divide-y divide-border-soft rounded-lg bg-surface",
        big &&
          "col-start-3 row-start-3 mt-3 max-h-[min(14rem,20vh)] overflow-y-auto",
      )}
    >
      {shown.map((counter) => {
        const Icon = COUNTER_ICONS[counter.icon];
        return (
          <li
            key={counter.id}
            className={cn(
              "flex items-center gap-3 pl-4 pr-3",
              big ? "min-h-16" : "min-h-14",
            )}
          >
            <Icon className="size-[18px] shrink-0 text-ink-faint" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-muted">
              {counter.name}
            </span>
            <CounterStepper
              counter={counter}
              quiet={big}
              keys={counter === byShortcut(shown)}
            />
          </li>
        );
      })}
    </ul>
  );
}
