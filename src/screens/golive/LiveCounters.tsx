import { CounterStepper } from "../../components/CounterStepper";
import { Card } from "../../components/ui";
import { COUNTER_ICONS } from "../../lib/counterIcons";
import { useCounters } from "../../lib/useCounters";

/** The numbers viewers see, within reach during the live. */
export function LiveCounters() {
  const shown = useCounters().filter((counter) => counter.shown);
  if (!shown.length) return null;
  return (
    <div className="grid gap-2 @min-[46rem]:grid-cols-2">
      {shown.map((counter) => {
        const Icon = COUNTER_ICONS[counter.icon];
        return (
          <Card
            key={counter.id}
            className="flex items-center gap-3 border border-border-soft bg-surface-2 px-3.5 py-2.5"
          >
            <Icon className="size-6 shrink-0 text-brass" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-display font-bold">
              {counter.name}
            </span>
            <CounterStepper counter={counter} />
          </Card>
        );
      })}
    </div>
  );
}
