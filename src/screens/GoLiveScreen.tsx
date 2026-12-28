import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useT } from "../lib/i18n";
import { runWhenIdle } from "../lib/idle";
import { isRunning } from "../lib/liveTargets";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import type { EngineState } from "../lib/types";
import { useFreshRehearsal } from "../lib/useFreshRehearsal";
import { useCompactWindow } from "../lib/useMediaQuery";
import { useObsNeed } from "../lib/useObsNeed";
import { useObsWatch } from "../lib/useObsWatch";
import { BeforeLive } from "./golive/BeforeLive";
import { OnAir } from "./golive/OnAir";

const ObsWizard = lazy(() =>
  import("../components/ObsWizard").then((m) => ({ default: m.ObsWizard })),
);

/** Measuring the upload right away would compete with the app that is still opening. */
const UPLOAD_TEST_IDLE_MS = 5_000;

export function GoLiveScreen() {
  const slim = useCompactWindow();
  const need = useObsNeed();
  const [setup, setSetup] = useState(false);
  const openSetup = () => setSetup(true);
  const onAir = useStore((s) => s.snapshot.state === "live");
  useAnnounceLive();
  useObsWatch();
  useFirstReadings();
  useFreshRehearsal();
  const mouseOnBar = useMouseOnBar();
  return (
    <>
      {onAir ? (
        <OnAir need={need} slim={slim} onSetup={openSetup} />
      ) : (
        <BeforeLive
          need={need}
          slim={slim}
          mouseOnBar={mouseOnBar}
          onSetup={openSetup}
        />
      )}
      {setup && (
        <Suspense>
          <ObsWizard
            onClose={() => {
              setSetup(false);
              void useStore.getState().runObsCheck(true);
            }}
          />
        </Suspense>
      )}
    </>
  );
}

/** Lives here because the bar of the live and the one before it take each other's place. */
function useMouseOnBar() {
  const onBar = useRef(false);
  useEffect(() => {
    const note = ({ target }: PointerEvent) => {
      onBar.current =
        target instanceof Element && target.closest("[data-live-bar]") !== null;
    };
    window.addEventListener("pointerover", note, true);
    return () => window.removeEventListener("pointerover", note, true);
  }, []);
  return onBar;
}

function useAnnounceLive() {
  const t = useT();
  const state = useStore((s) => s.snapshot.state);
  // Opening the screen in the middle of a live is no news.
  const before = useRef<EngineState>(state);
  useEffect(() => {
    if (state === "live" && before.current !== "live")
      toast.success(t("golive.toast.live"));
    before.current = state;
  }, [state, t]);
}

/** What the PC can encode with and how much its internet uploads, read once and out of the way. */
function useFirstReadings() {
  const onAir = useStore((s) => isRunning(s.snapshot));
  const measured = useStore((s) => s.uploadMbps !== null);
  const listed = useStore((s) => s.encoders.length > 0);
  useEffect(() => {
    if (!listed)
      return runWhenIdle(() => void useStore.getState().refreshEncoders());
  }, [listed]);
  useEffect(() => {
    if (onAir || measured) return;
    let cancel = () => {};
    const schedule = () => {
      cancel = runWhenIdle(() => {
        // After a login start in the tray, the test waits until the window opens.
        if (document.hidden)
          document.addEventListener("visibilitychange", schedule, {
            once: true,
          });
        else if (useStore.getState().snapshot.state === "stopped")
          void useStore
            .getState()
            .runUploadTest()
            .catch(() => {});
      }, UPLOAD_TEST_IDLE_MS);
    };
    schedule();
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [onAir, measured]);
}
