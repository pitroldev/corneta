import { useState } from "react";
import { api } from "../lib/api";
import { OBS_DOWNLOAD_URL } from "../lib/encoder";
import { useI18n, type MessageKey } from "../lib/i18n";
import { isRunning } from "../lib/liveTargets";
import type { ObsNeed } from "../lib/obsNeed";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { useEncoder } from "../lib/useEncoder";
import { openExternal } from "../lib/utils";

type Text = { title: MessageKey; body: MessageKey };

/** What is wrong with OBS and what to expect, in two short sentences. */
const TEXT: Partial<Record<ObsNeed, Text>> = {
  opens: { title: "golive.obs.closed", body: "golive.obs.closed.opens" },
  open: { title: "golive.obs.closed", body: "golive.obs.closed.open" },
  install: { title: "golive.obs.missing", body: "golive.obs.missing.body" },
  point: { title: "golive.obs.elsewhere", body: "golive.obs.elsewhere.body" },
  password: { title: "golive.obs.password", body: "golive.obs.password.body" },
  remote: { title: "golive.obs.remote", body: "golive.obs.remote.body" },
  retry: { title: "golive.obs.silent", body: "golive.obs.silent.body" },
  paste: { title: "golive.obs.unset", body: "golive.obs.unset.body" },
};

/** What to expect once something waits for the picture, and starting it elsewhere would air it. */
const WAITING: Partial<Record<ObsNeed, MessageKey>> = {
  opens: "components.obsLights.open.closed.body",
  open: "golive.obs.missing.body",
  point: "golive.rehearsal.elsewhere",
  remote: "golive.obs.unchecked",
  paste: "golive.obs.unset.waiting",
};

/** The one thing to do about OBS, and why. */
export function useObsFix(need: ObsNeed, onSetup: () => void) {
  const { t } = useI18n();
  const { name } = useEncoder();
  const waiting = useStore(
    (s) => s.entering || s.rehearsing || isRunning(s.snapshot),
  );
  const [busy, setBusy] = useState(false);
  const run = async (step: () => Promise<unknown>, failed: () => void) => {
    setBusy(true);
    try {
      await step();
      await useStore.getState().runObsCheck(true);
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };
  const text = TEXT[need];
  const title = text && t(text.title, { app: name });
  const body = text && t((waiting && WAITING[need]) || text.body);
  const steps: Partial<Record<ObsNeed, { label: string; run: () => void }>> = {
    install: {
      label: t("components.obsLights.open.missing.cta"),
      run: () => void openExternal(OBS_DOWNLOAD_URL),
    },
    point: {
      label: t("golive.obs.point"),
      // The setup explains what kept it from working.
      run: () => void run(useStore.getState().configureObs, onSetup),
    },
  };
  const openObs = {
    label: t("components.obsLights.open.closed.cta"),
    run: () =>
      void run(
        () => api.openObs(),
        () => toast.error(t("components.obsLights.open.failed")),
      ),
  };
  const setup = { label: t("golive.obs.setup", { app: name }), run: onSetup };
  return {
    busy,
    title,
    body,
    why: title && `${title} ${body}`,
    action: !text
      ? null
      : need === "open" || need === "opens"
        ? openObs
        : (steps[need] ?? setup),
  };
}
