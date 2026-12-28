import { Check } from "lucide-react";
import { cn } from "../lib/utils";

export function OptionCheck({
  disabled = false,
  checked,
  onToggle,
  title,
  desc,
  className,
}: {
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  title: string;
  desc: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      disabled={disabled}
      aria-checked={checked}
      onClick={onToggle}
      className={cn(
        "mt-2.5 flex w-full items-center gap-2 rounded-md bg-surface-2 px-2.5 py-2 text-left",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded border-2 transition-colors",
          checked
            ? "border-brass bg-brass text-brass-ink"
            : "border-border text-transparent",
        )}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="text-xs leading-snug">
        <strong className="text-ink">{title}</strong>
        <span className="block text-ink-faint">{desc}</span>
      </span>
    </button>
  );
}
