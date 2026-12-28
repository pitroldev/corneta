import type { ReactNode } from "react";
import { AlertTriangle, Check, Loader2, Plug, RotateCcw } from "lucide-react";
import { cn } from "../../lib/utils";

const TONES = {
  ok: ["bg-ok/15 text-ok", Check],
  warn: ["bg-warn/15 text-warn", AlertTriangle],
  bad: ["bg-bad/15 text-bad", AlertTriangle],
  busy: ["bg-brass/15 text-brass", Loader2],
  back: ["bg-brass/15 text-brass", RotateCcw],
  quiet: ["bg-surface-3 text-ink-muted", Plug],
} as const;
export type BarTone = keyof typeof TONES;

/** The bar at the foot of the Live screen, where everything about being on air is decided. */
export function Bar({
  live = false,
  slim,
  children,
}: {
  live?: boolean;
  slim: boolean;
  children: ReactNode;
}) {
  return (
    <div
      data-live-bar
      className={cn(
        "flex items-center gap-4 rounded-lg border-2 bg-surface p-3 pop",
        slim ? "min-h-[66px] py-2" : "min-h-[78px] pl-4",
        live ? "border-live/50" : "border-border",
      )}
    >
      {children}
    </div>
  );
}

export function BarText({
  tone,
  title,
  picture,
  children,
}: {
  tone: BarTone;
  title: ReactNode;
  /** A frame of the live, which then carries the icon. */
  picture?: { src: string; alt: string };
  children?: ReactNode;
}) {
  const [colors, Icon] = TONES[tone];
  const icon = (
    <Icon
      className={cn(
        picture ? "size-4" : "size-5",
        tone === "busy" && "animate-spin",
      )}
      strokeWidth={tone === "ok" ? 2.8 : 2.2}
    />
  );
  return (
    <div role="status" className="flex min-w-0 flex-1 items-center gap-3.5">
      {picture ? (
        <span className="relative -my-0.5 shrink-0">
          <img
            src={picture.src}
            alt={picture.alt}
            className="aspect-video w-24 rounded-md bg-night object-contain"
          />
          <span className="absolute -bottom-1.5 -right-1.5 rounded-full bg-surface p-0.5">
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full",
                colors,
              )}
            >
              {icon}
            </span>
          </span>
        </span>
      ) : (
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-md",
            colors,
          )}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-pretty font-display text-base font-extrabold leading-tight">
          {title}
        </p>
        {children && (
          <p className="mt-0.5 text-pretty text-xs text-ink-muted">
            {children}
          </p>
        )}
      </div>
    </div>
  );
}
