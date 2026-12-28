import { useEffect, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { AlertTriangle, Check, Info, Undo2, X } from "lucide-react";
import {
  closedByEscape,
  useToasts,
  type ToastItem,
  type ToastKind,
} from "../lib/toast";
import { useT } from "../lib/i18n";
import { cn } from "../lib/utils";

const ICON: Partial<Record<ToastKind, typeof Info>> = {
  success: Check,
  error: AlertTriangle,
  info: Info,
};
const LOOK: Record<ToastKind, string> = {
  success: "bg-ok text-night",
  error: "bg-bad text-night",
  info: "bg-surface-3 text-ink ring-1 ring-border",
  undo: "bg-surface-3 text-ink ring-1 ring-border",
};

/**
 * Notices hang from the title bar, the one strip with nothing to read or press. The floating chat
 * has no room there, so its notices start right below the bar.
 */
export function Toaster({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);

  const closing = closedByEscape(toasts)?.id;
  useEffect(() => {
    if (!closing) return;
    const close = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector('[role="dialog"]')
      )
        return;
      e.preventDefault();
      dismiss(closing);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [closing, dismiss]);
  return (
    <div
      role="region"
      data-beside-dialogs
      aria-label={t("components.toaster.region.aria")}
      // Both sides stay free for the app name and the window buttons.
      className={cn(
        "pointer-events-none fixed z-[100] flex flex-col-reverse items-center justify-end gap-1.5",
        compact ? "inset-x-2 top-10" : "inset-x-40 top-1",
      )}
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => (
          <Notice key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function Notice({ item }: { item: ToastItem }) {
  const t = useT();
  const act = useToasts((s) => s.act);
  const dismiss = useToasts((s) => s.dismiss);
  const pause = useToasts((s) => s.pause);
  const resume = useToasts((s) => s.resume);

  // It waits while the pointer or the focus is on it, so that its button can be reached. The time and
  // the bar that shows it stop together: a still bar means that nothing leaves.
  const [pointer, setPointer] = useState(false);
  const [focus, setFocus] = useState(false);
  const waits = pointer || focus;
  useEffect(() => {
    if (waits) pause(item.id);
    else resume(item.id);
  }, [waits, item.id, pause, resume]);

  const Icon = ICON[item.kind];
  return (
    <m.div
      layout="position"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -14 }}
      transition={{ type: "spring", stiffness: 520, damping: 38 }}
      role={item.kind === "error" ? "alert" : "status"}
      onMouseEnter={() => setPointer(true)}
      onMouseLeave={() => setPointer(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
      className={cn(
        "pointer-events-auto relative flex min-h-7 max-w-full items-start gap-2 overflow-hidden rounded-md pl-2.5 pr-1 text-[13px] font-bold leading-5",
        LOOK[item.kind],
      )}
    >
      {Icon && (
        <Icon
          className="mt-1.5 size-4 shrink-0"
          strokeWidth={item.kind === "success" ? 3 : 2.4}
          aria-hidden
        />
      )}
      <div className="min-w-0 max-w-[34rem] py-1 text-pretty [overflow-wrap:anywhere]">
        <p>
          {item.message}
          {!!item.more && ` ${t("core.undo.more", { n: item.more })}`}
        </p>
        {item.notes?.map((note) => (
          <p key={note} className="font-medium text-ink-muted">
            {note}
          </p>
        ))}
      </div>
      {item.action && (
        <button
          onClick={() => act(item.id)}
          data-on-brass={item.kind === "undo" ? "" : undefined}
          className={cn(
            "mt-0.5 inline-flex h-6 shrink-0 items-center gap-1.5 rounded-sm px-2 font-display text-xs font-extrabold",
            item.kind === "undo"
              ? "bg-brass text-brass-ink hover:bg-brass-strong"
              : "bg-current/15 hover:bg-current/25",
          )}
        >
          {item.kind === "undo" && (
            <Undo2 className="size-3.5" strokeWidth={3} aria-hidden />
          )}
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
      {item.kind === "undo" && (
        <span
          key={item.round}
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-brass [animation:run-out_linear_forwards]"
          style={{
            animationDuration: `${item.lasts}ms`,
            animationPlayState: waits ? "paused" : "running",
          }}
        />
      )}
    </m.div>
  );
}
