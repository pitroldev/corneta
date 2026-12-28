import { AlertTriangle, Check } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui";
import { useT, type MessageKey } from "../../lib/i18n";
import { ObsConfigSaveError } from "../../lib/obsCoordinator";
import { OBS_STATES, type ObsState } from "../../lib/settingsState";
import { useStore } from "../../lib/store";
import { addStep } from "../../lib/telemetry";
import { useEncoder } from "../../lib/useEncoder";
import { SettingRow } from "./SettingPrimitives";
import { useObsState, useOnAir } from "./useObsState";

const ObsWizard = lazy(() =>
  import("../../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);

/** The sentence for each state; a connected OBS says what it sends instead. */
const SENTENCES: Record<Exclude<ObsState, "connected">, MessageKey> = {
  checking: "components.obsLights.remote.checking.body",
  noSignal: "settings.obs.connection.missing",
  byHand: "settings.obs.connection.byHand",
  toPaste: "settings.obs.connection.toPaste",
  install: "components.obsLights.open.missing.title",
  open: "components.obsLights.open.closed.title",
  enableRemote: "components.obsLights.remote.off.title",
  password: "components.obsLights.remote.password.title",
  retry: "components.obsLights.remote.retry.title",
  point: "components.obsLights.pointed.todo.title",
};

export function ObsConnection() {
  const t = useT();
  const { app, name, byHand } = useEncoder();
  const obs = useStore((s) => s.obs);
  const checkObs = useStore((s) => s.checkObs);
  const typedPassword = useStore((s) => s.config!.settings.obsPassword !== "");
  const onAir = useOnAir();
  const [asked, setAsked] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [wizard, setWizard] = useState(false);
  const state = useObsState(asked);
  const { text, tone } = OBS_STATES[state];
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // An answer from before the live says nothing about it, and the other way around.
  useEffect(() => setAsked(false), [onAir]);

  const test = async () => {
    setTesting(true);
    setSaveFailed(false);
    addStep("obs_check_started", { stage: "obs_check" });
    let unsaved = false;
    try {
      await checkObs(true);
    } catch (error) {
      unsaved = error instanceof ObsConfigSaveError;
    }
    if (!mounted.current) return;
    setAsked(true);
    setSaveFailed(unsaved);
    setTesting(false);
  };

  const sentence = () => {
    if (saveFailed) return t("settings.obs.test.saveFailed");
    if (state === "password" && typedPassword)
      return t("settings.obs.connection.refused");
    if (state !== "connected") return t(SENTENCES[state], { app: name });
    if (onAir && !asked) return t("settings.obs.connection.arriving");
    return obs && obs !== "loading" && obs.width > 0
      ? t("settings.obs.connection.video", {
          width: obs.width,
          height: obs.height,
          fps: obs.fps,
        })
      : t("components.obsLights.pointed.title");
  };
  const wrong = saveFailed || tone === "warn" || tone === "bad";

  return (
    <SettingRow
      id="obs.connection"
      title={t("settings.obs.connection.title")}
      desc={
        <span
          role="status"
          className={
            wrong
              ? "flex items-start gap-1.5 font-semibold text-warn"
              : undefined
          }
        >
          {wrong && (
            <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          )}
          {sentence()}
        </span>
      }
      below={
        !onAir &&
        state !== "connected" && (
          <Button
            size="sm"
            variant={wrong && !byHand ? "primary" : "subtle"}
            className="mt-2.5"
            onClick={() => setWizard(true)}
          >
            {byHand
              ? t("settings.obs.connection.steps")
              : t("golive.obs.setup", { app: name })}
          </Button>
        )
      }
    >
      {tone === "ok" && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-ok">
          <Check className="size-4" strokeWidth={3} aria-hidden />
          {t(text)}
        </span>
      )}
      {app === "obs" && (
        <Button size="sm" loading={testing} onClick={() => void test()}>
          {t("settings.obs.test.button")}
        </Button>
      )}
      {wizard && (
        <Suspense>
          <ObsWizard onClose={() => setWizard(false)} />
        </Suspense>
      )}
    </SettingRow>
  );
}
