import { Minus, Plus } from "lucide-react";
import { api } from "../lib/api";
import { counterValue } from "../lib/counters";
import { useT } from "../lib/i18n";
import { toast } from "../lib/toast";
import type { CounterState } from "../lib/types";
import { draftInputProps, useDraft } from "../lib/useDraft";
import { cn, errMsg } from "../lib/utils";
import { KeyTip } from "./KeyTip";
import { Button } from "./ui";

/** Adds, takes or types a counter's number; the new value comes back through `useCounters`. */
export function CounterStepper({
  counter,
  quiet = false,
  keys = false,
}: {
  counter: CounterState;
  /** Where something else on the screen is the main thing to do. */
  quiet?: boolean;
  /** The keyboard shortcuts change this one. */
  keys?: boolean;
}) {
  const t = useT();
  const { id, name, value } = counter;
  const send = (change: Promise<number>) =>
    void change.catch((error: unknown) => toast.error(errMsg(error)));
  const typed = useDraft(
    String(value),
    (text) => send(api.setCounter(id, counterValue(text))),
    (text) => String(counterValue(text)),
  );
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        size="sm"
        className="relative w-9 px-0"
        aria-label={t("counter.less", { name })}
        onClick={() => send(api.changeCounter(id, -1))}
      >
        <Minus className="size-4" aria-hidden />
        {keys && <KeyTip of="counterDownShortcut" />}
      </Button>
      <input
        {...draftInputProps(typed)}
        inputMode="numeric"
        maxLength={5}
        aria-label={t("counter.value", { name })}
        className={cn(
          "h-9 rounded-md border-2 border-transparent bg-transparent text-center font-display font-extrabold tabular-nums outline-none hover:border-border focus:border-brass",
          quiet ? "w-16 text-xl text-ink" : "w-20 text-2xl text-brass",
        )}
      />
      <Button
        size="sm"
        variant={quiet ? "subtle" : "primary"}
        className="relative w-9 px-0"
        aria-label={t("counter.more", { name })}
        onClick={() => send(api.changeCounter(id, 1))}
      >
        <Plus className="size-4" aria-hidden />
        {keys && <KeyTip of="counterUpShortcut" />}
      </Button>
    </div>
  );
}
