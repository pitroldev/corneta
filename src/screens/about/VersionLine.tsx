import { useEffect, useState } from "react";
import { Check, Loader2, RefreshCw } from "lucide-react";
import { Button, IconButton } from "../../components/ui";
import { useInstallUpdate } from "../../components/useInstallUpdate";
import { IS_TAURI } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { checkNow, useUpdate } from "../../lib/updater";

function useAppVersion(): string {
  const [version, setVersion] = useState(__APP_VERSION__);
  useEffect(() => {
    if (!IS_TAURI) return;
    void import("@tauri-apps/api/app")
      .then(({ getVersion }) => getVersion())
      .then(setVersion)
      .catch(() => {
        /* Keep the build version when native lookup is unavailable. */
      });
  }, []);
  return version;
}

/** The version in use and whether there is a newer one, which only an answer can tell. */
export function VersionLine() {
  const t = useT();
  const version = useAppVersion();
  useEffect(() => {
    // The scheduled check may not have run yet, or may have found no internet.
    if (["never", "failed"].includes(useUpdate.getState().check))
      void checkNow();
  }, []);
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="text-ink-muted">{t("about.version", { version })}</span>
      <span role="status" className="flex items-center gap-x-3">
        <State />
      </span>
    </div>
  );
}

function State() {
  const t = useT();
  const check = useUpdate((s) => s.check);
  const { info, installing, live, install } = useInstallUpdate();
  if (installing) return <Working>{t("components.update.inProgress")}</Working>;
  if (info)
    return (
      <>
        <span className="font-bold">
          {info.version
            ? t("about.update.found", { version: info.version })
            : t("about.update.found.store")}
        </span>
        <Button
          variant="primary"
          size="sm"
          disabled={live}
          title={live ? t("components.update.cta.blocked.title") : undefined}
          onClick={install}
        >
          {t("components.update.cta")}
        </Button>
      </>
    );
  if (check === "busy")
    return <Working>{t("components.update.check.busy")}</Working>;
  if (check === "failed")
    return (
      <>
        <span className="font-semibold text-warn">
          {t("about.update.failed")}
        </span>
        <Button size="sm" onClick={() => void checkNow()}>
          {t("about.update.again")}
        </Button>
      </>
    );
  if (check === "current")
    return (
      <>
        <span className="flex items-center gap-1.5 font-bold text-ok">
          <Check className="size-4" strokeWidth={3} aria-hidden />
          {t(
            import.meta.env.VITE_STORE === "1"
              ? "about.update.current.store"
              : "about.update.current",
          )}
        </span>
        <IconButton
          label={t("components.update.check.cta")}
          onClick={() => void checkNow()}
        >
          <RefreshCw className="size-4" />
        </IconButton>
      </>
    );
  // The browser demo and a contributor build have no newer version to look for.
  return null;
}

function Working({ children }: { children: string }) {
  return (
    <span className="flex items-center gap-2 text-ink-muted">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {children}
    </span>
  );
}
