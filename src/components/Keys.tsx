import type { ComponentProps } from "react";
import { cn } from "../lib/utils";

/** One key, as on the keyboard. */
export function KeyCap({
  children,
  className,
  ...rest
}: ComponentProps<"kbd">) {
  return (
    <kbd
      {...rest}
      className={cn(
        "inline-grid h-6 min-w-6 place-items-center whitespace-nowrap rounded-sm border-b-2 border-black/30 bg-surface-3 px-1.5 font-display text-xs font-bold leading-none text-ink",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** Keys pressed together, one after the other. */
export function Keys({
  keys,
  className,
  keyClassName,
}: {
  keys: readonly string[];
  className?: string;
  keyClassName?: string;
}) {
  return (
    <kbd className={cn("inline-flex flex-wrap gap-1 align-middle", className)}>
      {keys.map((key) => (
        <KeyCap key={key} className={keyClassName}>
          {key}
        </KeyCap>
      ))}
    </kbd>
  );
}
