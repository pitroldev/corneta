import { Smile } from "lucide-react";
import { Toggle } from "../../components/ui";

/** Insert rich content into a complete translated sentence to preserve word order. */
export function splitAt(text: string, mark: string): [string, string] {
  const i = text.indexOf(mark);
  return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + mark.length)];
}

export function ToggleRow({
  icon: Icon,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  icon: typeof Smile;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-surface-2 px-2.5 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="size-4 shrink-0 text-brass" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-ink-muted">
            {label}
          </span>
          {hint && (
            <span className="text-[11px] leading-snug text-ink-faint">
              {hint}
            </span>
          )}
        </span>
      </span>
      <Toggle
        checked={checked}
        onChange={onChange}
        label={label}
        disabled={disabled}
      />
    </div>
  );
}

/** A switch with nothing but its name. */
export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-9 items-center justify-between gap-2 text-sm font-semibold text-ink-muted">
      {label}
      <Toggle checked={checked} onChange={onChange} label={label} />
    </label>
  );
}

export function StepNum({ n }: { n: number }) {
  return (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brass text-[11px] font-extrabold text-brass-ink">
      {n}
    </span>
  );
}
