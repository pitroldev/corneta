import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { flushSync } from "react-dom";
import { endedOnScreen } from "../lib/endedLive";
import { useT } from "../lib/i18n";
import { runWhenIdle } from "../lib/idle";
import { isRunning } from "../lib/liveTargets";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import type { EngineState } from "../lib/types";
import { offerReport } from "../lib/useAnnounceEnd";
import { useFreshRehearsal } from "../lib/useFreshRehearsal";
import { useCompactWindow } from "../lib/useMediaQuery";
import { useObsNeed } from "../lib/useObsNeed";
import { useObsWatch } from "../lib/useObsWatch";
import { BeforeLive } from "./golive/BeforeLive";
import { EndedGuard } from "./golive/EndedGuard";
import { OnAir } from "./golive/OnAir";
import { useDroppedLive, type Dropped } from "./golive/useDroppedLive";

const loadEnded = () => import("./golive/Ended");
const Ended = lazy(() => loadEnded().then((m) => ({ default: m.Ended })));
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
  useEffect(() => {
    if (onAir) return runWhenIdle(() => void loadEnded());
  }, [onAir]);
  return (
    <>
      {onAir ? (
        <OnAir need={need} slim={slim} onSetup={openSetup} />
      ) : (
        <OffAir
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

/** The live that has just ended, until it is put away, or all that the next one needs. */
function OffAir(props: Omit<ComponentProps<typeof BeforeLive>, "still">) {
  const t = useT();
  const still = useWayBack();
  const ended = useStore(endedOnScreen);
  const closeEnded = useStore((s) => s.closeEnded);
  if (!ended) return <BeforeLive {...props} still={still} />;
  const { slim, mouseOnBar } = props;
  return (
    <EndedGuard
      key={ended.airedAt}
      onFailed={() => {
        closeEnded();
        offerReport(ended, t);
      }}
    >
      <Suspense>
        <Ended
          ended={ended}
          still={still}
          slim={slim}
          mouseOnBar={mouseOnBar}
          onAgain={() => {
            flushSync(closeEnded);
            // The button left with the summary, so the focus goes to what took its place.
            document
              .querySelector<HTMLElement>("#screen-scroll h2")
              ?.focus({ preventScroll: true });
          }}
        />
      </Suspense>
    </EndedGuard>
  );
}

/**
 * The way back to a live that fell comes before its summary. From then on only ending that live
 * brings the summary: its platform may close it at any time, and nothing may take the place of what
 * the streamer is preparing.
 */
function useWayBack(): Dropped {
  const still = useDroppedLive();
  const open = still.dropped !== null;
  const ending = useRef(false);
  useEffect(() => {
    if (open || ending.current) useStore.getState().offerWayBack(open);
  }, [open]);
  useEffect(() => {
    ending.current = still.ending;
  }, [still.ending]);
  return still;
}

/** Lives here because the bar of the live and the one before it take each other's place. */
function useMouseOnBar() {
  const onBar = useRef(false);
  useEffect(() => {
    let place: DOMRect | undefined;
    const note = ({ target, clientX: x, clientY: y }: PointerEvent) => {
      const bar =
        target instanceof Element && target.closest("[data-live-bar]");
      if (bar) place = bar.getBoundingClientRect();
      // Between one bar and the next there may be none, and the mouse did not go anywhere.
      onBar.current =
        place !== undefined &&
        x >= place.left &&
        x <= place.right &&
        y >= place.top &&
        y <= place.bottom;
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
