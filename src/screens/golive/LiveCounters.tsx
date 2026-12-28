import { CounterStepper } from "../../components/CounterStepper";
import { COUNTER_ICONS } from "../../lib/counterIcons";
import { useCounters } from "../../lib/useCounters";

/** The numbers viewers see, within reach during the live. */
export function LiveCounters() {
  const shown = useCounters().filter((counter) => counter.shown);
  if (!shown.length) return null;
  return (
    <ul className="shrink-0 divide-y divide-border-soft rounded-lg bg-surface">
      {shown.map((counter) => {
        const Icon = COUNTER_ICONS[counter.icon];
        return (
          <li
            key={counter.id}
            className="flex min-h-14 items-center gap-3 pl-4 pr-3"
          >
            <Icon className="size-[18px] shrink-0 text-ink-faint" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-muted">
              {counter.name}
            </span>
            <CounterStepper counter={counter} />
          </li>
        );
      })}
    </ul>
  );
}
