import { AlertTriangle, ChevronRight, X } from "lucide-react";
import { engineErrorTitle } from "../lib/engineError";
import { useStore } from "../lib/store";
import { useT } from "../lib/i18n";

/** The menu shows a healthy live; only one that fell or never began needs a line on every screen. */
export function LiveBar({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const refused = useStore((s) => s.refusal !== null);
  const failed = useStore(
    (s) => s.snapshot.state === "error" && !s.errorClosed,
  );
  const fell = useStore((s) => s.snapshot.dropped ?? false) && !refused;
  // The error of the last live is over once the next one is on its way.
  const entering = useStore((s) => s.entering);
  const closeError = useStore((s) => s.closeError);
  if (entering || !(refused || failed)) return null;
  return (
    <div className="flex items-center border-b-2 border-bad bg-bad text-night">
      <button
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-1.5 text-left"
      >
        <AlertTriangle className="size-4 shrink-0" />
        <span className="font-display text-sm font-extrabold uppercase tracking-wide">
          {t(engineErrorTitle(fell))}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs opacity-90">
          {t("golive.bar.error.hint")}
        </span>
        <span className="flex items-center font-display text-xs font-extrabold uppercase">
          {t("golive.bar.panel")} <ChevronRight className="size-4" />
        </span>
      </button>
      <button
        onClick={closeError}
        aria-label={t("golive.bar.dismiss.aria")}
        className="grid size-8 shrink-0 place-items-center opacity-80 transition-opacity hover:opacity-100"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
