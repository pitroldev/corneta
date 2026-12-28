import { useEffect } from "react";
import { Download, Loader2, X } from "lucide-react";
import { useT } from "../lib/i18n";
import {
  announceUpdate,
  offerUpdate,
  scheduleUpdateChecks,
  subscribeUpdateStatus,
  useUpdate,
} from "../lib/updater";
import { Button } from "./ui";
import { useInstallUpdate } from "./useInstallUpdate";

export function UpdateBanner() {
  const t = useT();
  const { info, installing, live, install } = useInstallUpdate();
  const dismissed = useUpdate((s) => s.dismissed);
  const dismiss = useUpdate((s) => s.dismiss);
  const progress = useUpdate((s) => s.progress);
  // After reload only the native lock is known, not the download's current phase.
  const phase = useUpdate((s) => (s.installing ? s.phase : null));

  useEffect(() => scheduleUpdateChecks(offerUpdate), []);
  useEffect(subscribeUpdateStatus, []);
  useEffect(() => {
    if (info?.version) void announceUpdate(info.version, live);
  }, [info, live]);

  if ((!info || dismissed) && !installing) return null;

  const pct = progress == null ? null : Math.round(progress * 100);

  return (
    <div className="flex flex-wrap items-center gap-3 border-b-2 border-brass/40 bg-brass/10 px-4 py-2 text-sm">
      <Download className="size-4 shrink-0 text-brass" />
      <span className="min-w-0 flex-1 basis-64">
        <strong className="font-display font-bold">
          {info?.source === "store"
            ? t("components.update.store.headline")
            : info
              ? t("components.update.headline", { version: info.version })
              : t("components.update.inProgress")}
        </strong>
        <span className="ml-2 text-ink-muted">
          {installing
            ? t("golive.block.updating")
            : live
              ? t("components.update.blocked.live")
              : t(
                  info?.source === "store"
                    ? "components.update.store.ready"
                    : "components.update.ready",
                )}
        </span>
      </span>

      {installing ? (
        <span
          className="flex items-center gap-2 text-xs font-semibold text-ink-muted"
          role="status"
        >
          <Loader2 className="size-4 animate-spin" />
          {phase == null
            ? t("components.update.inProgress")
            : phase === "installing"
              ? t(
                  info?.source === "store"
                    ? "components.update.store.installing"
                    : "components.update.installing",
                )
              : pct == null
                ? t("components.update.downloading")
                : t("components.update.downloading.pct", { pct })}
        </span>
      ) : (
        <Button
          variant="primary"
          size="sm"
          disabled={live}
          title={live ? t("components.update.cta.blocked.title") : undefined}
          onClick={install}
        >
          {t("components.update.cta")}
        </Button>
      )}

      {!installing && (
        <button
          onClick={dismiss}
          className="rounded p-1 text-ink-faint transition-colors hover:bg-surface-3 hover:text-ink"
          title={t("components.update.dismiss.title")}
          aria-label={t("components.update.dismiss.aria")}
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
