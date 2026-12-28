import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../../lib/i18n";
import { asksAboutObs, type ObsNeed } from "../../lib/obsNeed";
import { readiness, readinessContext } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import type { Prepare } from "../../lib/store/types";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";
import { endLive } from "./endLive";

// It lasts only for this process; persisting it would hide future OBS warnings.
let skippedObsOnce = false;
/** A picture that takes longer than this needs a hand. */
const LATE_MS = 20_000;

/** What GO LIVE leads to: the question about OBS, the wait for the picture and what went wrong. */
export function useGoLive(
  need: ObsNeed,
  /** The broadcast of a live that fell is still there to go back to. */
  stillOpen: boolean,
  onSetup: () => void,
) {
  const t = useT();
  const starting = useStore((s) => s.snapshot.state === "starting");
  const ingestLive = useStore((s) => s.snapshot.ingestLive ?? false);
  const obsStart = useStore((s) => s.obsStart);
  const asked = useStore((s) => s.entering);
  const [warned, setWarned] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [late, setLate] = useState(false);
  // What to do about a live that fell, while the question about OBS is open.
  const resume = useRef<boolean | undefined>(undefined);
  const closeWarning = useCallback(() => {
    resume.current = undefined;
    setWarned(false);
  }, []);
  // A start goes on while the streamer looks at another screen, where no setup can open.
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  useEffect(() => {
    // The question was about going back to a live that is no longer there, or a start that came
    // from the shortcut or the phone answered it.
    if (asked || (!stillOpen && resume.current !== undefined)) closeWarning();
  }, [asked, stillOpen, closeWarning]);

  useEffect(() => {
    setLate(false);
    if (!starting || ingestLive) return;
    const id = setTimeout(() => {
      setLate(true);
      void useStore.getState().pollObs();
    }, LATE_MS);
    return () => clearTimeout(id);
    // OBS may take long to open, and only then does its picture start to be late.
  }, [starting, ingestLive, obsStart]);

  const enter = (prepare?: Prepare) => {
    const choice = resume.current;
    closeWarning();
    const { config, chatLogin, toggleTarget, start } = useStore.getState();
    // One that lacks something would keep the others from going live.
    const { pending } = readiness(
      config!.targets,
      readinessContext(config!.settings, chatLogin),
    );
    for (const { target } of pending) toggleTarget(target.id);
    // The store tells what went wrong, to this bar and to whoever is on another screen.
    start({ resume: choice, prepare }).catch(() => {});
  };

  const go = (choice?: boolean) => {
    resume.current = choice;
    if (!skippedObsOnce && asksAboutObs(need)) setWarned(true);
    else enter();
  };

  /** Gives the start up for the setup, which explains what is left to do in OBS. */
  const setupInstead = (why: string) => {
    if (!here.current) throw new Error(why);
    onSetup();
    return false;
  };

  return {
    asked,
    /** GO LIVE was pressed with an OBS that would not send the picture here. */
    warned: warned && asksAboutObs(need),
    fixing,
    late,
    go,
    goAnyway: () => {
      skippedObsOnce = true;
      enter();
    },
    pointAndGo: () =>
      enter(async (wanted) => {
        try {
          await useStore.getState().configureObs();
        } catch (error) {
          if (wanted()) return setupInstead(errMsg(error));
        }
        return true;
      }),
    /** The live already waits, and OBS was about to send the picture somewhere else. */
    pointAndStream: async () => {
      setFixing(true);
      try {
        await useStore.getState().pointObsAndStream();
      } catch (error) {
        onSetup();
        toast.error(errMsg(error));
      } finally {
        setFixing(false);
      }
    },
    /** Another program holds the port that OBS sends the picture through. */
    movePortAndGo: () =>
      enter(async (wanted) => {
        const { moveIngestPort, closeError } = useStore.getState();
        if ((await moveIngestPort()) || !wanted()) return true;
        // The port is solved. What is left is the new address, which the setup shows.
        closeError();
        return setupInstead(t("golive.obs.unset"));
      }),
    closeWarning,
    cancel: () => endLive(t),
  };
}

export type GoLive = ReturnType<typeof useGoLive>;
