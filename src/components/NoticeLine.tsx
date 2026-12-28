import type { ComponentType, ReactNode } from "react";
import { cn } from "../lib/utils";

const TONES = {
  ok: ["bg-ok/12", "text-ok"],
  brass: ["bg-brass/15", "text-brass"],
  warn: ["bg-warn/12", "text-warn"],
  bad: ["bg-bad/12", "text-bad"],
} as const;

/** One thing to know and what to do about it, in a line that leaves room for the rest. */
export function NoticeLine({
  tone,
  icon: Icon,
  title,
  children,
  actions,
  className,
}: {
  tone: keyof typeof TONES;
  icon: ComponentType<{ className?: string }>;
  title: string;
  /** The rest of the sentence. */
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const [fill, ink] = TONES[tone];
  return (
    <div
      role={tone === "bad" ? "alert" : "status"}
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-3 rounded-lg py-1.5 pl-4 pr-2 text-sm",
        fill,
        className,
      )}
    >
      <Icon className={cn("size-[18px] shrink-0", ink)} />
      <p className="min-w-0 flex-1 text-pretty text-ink-muted">
        <strong className="font-bold text-ink">{title}</strong>
        {children && <> {children}</>}
      </p>
      {actions && (
        <span className="flex shrink-0 items-center gap-1">{actions}</span>
      )}
    </div>
  );
}
