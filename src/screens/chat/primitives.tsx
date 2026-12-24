import { Smile } from "lucide-react";
import { type ReactNode } from "react";
import { PlatformGlyph, Toggle } from "../../components/ui";
import { useT } from "../../lib/i18n";
import type { ChatPlatform } from "../../lib/types";
import { cn } from "../../lib/utils";

/** Insert rich content into a complete translated sentence to preserve word order. */
export function splitAt(text: string, mark: string): [string, string] {
  const i = text.indexOf(mark);
  return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + mark.length)];
}

export function FilterChip({
  label,
  id,
  on,
  dotClass,
  viewers,
  onClick,
}: {
  label: string;
  id: ChatPlatform;
  on: boolean;
  dotClass?: string;
  viewers?: string | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1 text-xs font-bold transition-colors",
        on
          ? "border-brass bg-brass/10 text-ink"
          : "border-border bg-surface text-ink-faint hover:text-ink-muted",
      )}
    >
      <PlatformGlyph id={id} size={14} />
      {dotClass && (
        <span
          className={cn("size-2 shrink-0 rounded-full", dotClass)}
          aria-hidden
        />
      )}
      <span>{label}</span>
      {viewers && (
        <span className="font-mono text-[11px] font-semibold tabular-nums text-ink-muted">
          {viewers}
        </span>
      )}
    </button>
  );
}

/** A small stream screen with an overlay in its place. */
export function PreviewFrame({
  position,
  left,
  children,
}: {
  position: string;
  left?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div>
      <p className="mb-1 text-xs font-bold text-ink-muted">
        {t("overlay.preview")}
      </p>
      <div
        className="flex aspect-video max-h-40 w-full rounded-md bg-black/60 p-2"
        style={{
          alignItems: position.startsWith("top")
            ? "flex-start"
            : position.startsWith("bottom")
              ? "flex-end"
              : "center",
          justifyContent:
            position.endsWith("left") || left
              ? "flex-start"
              : position.endsWith("right")
                ? "flex-end"
                : "center",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function OptRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-xs font-semibold text-ink-muted">
        {label}
      </span>
      {children}
    </div>
  );
}

export function ToggleRow({
  icon: Icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: typeof Smile;
  label: string;
  hint?: string;
  checked: boolean;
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
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

export function StepNum({ n }: { n: number }) {
  return (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brass text-[11px] font-extrabold text-brass-ink">
      {n}
    </span>
  );
}
