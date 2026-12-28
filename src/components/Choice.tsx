import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../lib/utils";

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
}

const SIZE = {
  sm: "h-8 px-3",
  md: "h-10 px-4",
  tall: "h-[74px] flex-col justify-center gap-1.5! px-3",
};

/** Picks one among a few options that all fit on the screen; for more than that, use `Select`. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
  className,
}: {
  label: string;
  value: T | null;
  options: readonly ChoiceOption<T>[];
  onChange: (value: T) => void;
  size?: "sm" | "md" | "tall";
  className?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  // One stop for Tab: the picked option, or the first one while nothing is picked.
  const stop =
    options.find((one) => one.value === value && !one.disabled)?.value ??
    options.find((one) => !one.disabled)?.value;
  const walk = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const radios = [
      ...group.current!.querySelectorAll<HTMLButtonElement>(
        '[role="radio"]:not(:disabled)',
      ),
    ];
    const at = radios.indexOf(document.activeElement as HTMLButtonElement);
    const next = radios[(at + step + radios.length) % radios.length];
    next?.focus();
    next?.click();
  };
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-label={label}
      className={cn("flex flex-wrap gap-1.5", className)}
    >
      {options.map((one) => {
        const picked = one.value === value;
        return (
          <button
            key={one.value}
            type="button"
            role="radio"
            aria-checked={picked}
            tabIndex={one.value === stop ? 0 : -1}
            disabled={one.disabled}
            title={one.title}
            data-on-brass={picked ? "" : undefined}
            onClick={() => onChange(one.value)}
            onKeyDown={walk}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-md font-display text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              SIZE[size],
              picked
                ? "bg-brass text-brass-ink"
                : "bg-surface-3 text-ink-muted hover:text-ink",
            )}
          >
            {one.label}
          </button>
        );
      })}
    </div>
  );
}
