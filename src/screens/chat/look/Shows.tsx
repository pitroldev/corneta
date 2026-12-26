import { Ban, Equal } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "../../../lib/utils";
import { mountDemo, type Demo } from "../../../overlay/demo";
import type { LookKey } from "../../../overlay/options";
import { useFirst } from "./controls";

/** Choices that are easier to understand moving: each one plays under the pointer. */
export function Shows({
  id,
  options,
  value,
  onPick,
}: {
  id: LookKey;
  options: readonly { value: string; label: string }[];
  /** Empty for the one that is like the rest. */
  value: string;
  onPick: (value: string) => void;
}) {
  const [shown, more] = useFirst(options, 12, (one) => one.value === value);
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {shown.map((option) => (
          <Show
            key={option.value}
            id={id}
            {...option}
            on={option.value === value}
            onPick={() => onPick(option.value)}
          />
        ))}
      </div>
      {more}
    </>
  );
}

function Show({
  id,
  value,
  label,
  on,
  onPick,
}: {
  id: LookKey;
  value: string;
  label: string;
  on: boolean;
  onPick: () => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const demo = useRef<Demo | null>(null);
  const Still = !value
    ? Equal
    : value === "none" || value === "plain"
      ? Ban
      : null;
  const still = !!Still;
  useEffect(() => {
    if (still) return;
    const mounted = mountDemo(host.current!, id, value);
    demo.current = mounted;
    return () => {
      demo.current = null;
      mounted.remove();
    };
  }, [id, value, still]);
  const play = () => demo.current?.play();
  const rest = () => demo.current?.rest();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      onPointerEnter={play}
      onPointerLeave={rest}
      onFocus={play}
      onBlur={rest}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-md border-2 transition-colors",
        on ? "border-brass" : "border-border-soft hover:border-brass/60",
      )}
    >
      <span
        ref={host}
        className="relative grid h-12 w-full place-items-center bg-night text-ink-faint"
        aria-hidden
      >
        {Still && <Still className="size-4" />}
      </span>
      <span
        data-on-brass={on ? "" : undefined}
        className={cn(
          "grid w-full flex-1 place-items-center px-1 py-1 text-center text-[11px] font-bold leading-tight",
          on ? "bg-brass text-brass-ink" : "bg-surface-2 text-ink-muted",
        )}
      >
        {label}
      </span>
    </button>
  );
}
