import { useEffect } from "react";
import { AnimatePresence, m } from "framer-motion";
import { AlertTriangle, Check, Info, X } from "lucide-react";
import { useToasts, type ToastKind } from "../lib/toast";
import { useT } from "../lib/i18n";
import { cn } from "../lib/utils";

const ICON: Record<ToastKind, typeof Info> = {
  success: Check,
  error: AlertTriangle,
  info: Info,
};
const LOOK: Record<ToastKind, string> = {
  success: "bg-ok text-night",
  error: "bg-bad text-night",
  info: "bg-surface-3 text-ink ring-1 ring-border",
};

/**
 * Notices hang from the title bar, the one strip with nothing to read or press. The floating chat
 * has no room there, so its notices start right below the bar.
 */
export function Toaster({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  const pause = useToasts((s) => s.pause);
  const resume = useToasts((s) => s.resume);

  useEffect(() => {
    if (!toasts.length) return;
    const close = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector('[role="dialog"]')
      )
        return;
      e.preventDefault();
      dismiss(toasts[toasts.length - 1].id);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [toasts, dismiss]);
  return (
    <div
      role="region"
      aria-label={t("components.toaster.region.aria")}
      // Both sides stay free for the app name and the window buttons.
      className={cn(
        "pointer-events-none fixed z-[100] flex flex-col-reverse items-center justify-end gap-1.5",
        compact ? "inset-x-2 top-10" : "inset-x-40 top-1",
      )}
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => {
          const Icon = ICON[item.kind];
          return (
            <m.div
              key={item.id}
              layout="position"
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ type: "spring", stiffness: 520, damping: 38 }}
              role={item.kind === "error" ? "alert" : "status"}
              // Pause dismissal while hovered or focused so actions remain reachable.
              onMouseEnter={() => pause(item.id)}
              onMouseLeave={() => resume(item.id)}
              onFocus={() => pause(item.id)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) resume(item.id);
              }}
              className={cn(
                "pointer-events-auto flex min-h-7 max-w-full items-start gap-2 rounded-md pl-2.5 pr-1 text-[13px] font-bold leading-5",
                LOOK[item.kind],
              )}
            >
              <Icon
                className="mt-1.5 size-4 shrink-0"
                strokeWidth={item.kind === "success" ? 3 : 2.4}
                aria-hidden
              />
              <p className="min-w-0 max-w-[34rem] py-1 [overflow-wrap:anywhere]">
                {item.message}
              </p>
              {item.action && (
                <button
                  onClick={() => {
                    item.action?.onClick();
                    dismiss(item.id);
                  }}
                  className="mt-0.5 h-6 shrink-0 rounded-sm bg-current/15 px-2 font-display text-xs font-extrabold hover:bg-current/25"
                >
                  {item.action.label}
                </button>
              )}
              <button
                aria-label={t("components.toaster.dismiss.aria")}
                onClick={() => dismiss(item.id)}
                className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-sm opacity-70 hover:opacity-100"
              >
                <X className="size-3.5" strokeWidth={2.6} aria-hidden />
              </button>
            </m.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
