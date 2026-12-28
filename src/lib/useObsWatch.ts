import { useEffect } from "react";
import { isRunning } from "./liveTargets";
import { useStore } from "./store";

const EVERY_MS = 6_000;

/** Reads OBS until stopped, as long as the window is in sight. */
export function watchObs(): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const check = () => {
    const { runObsCheck, refreshObsEnv, obs } = useStore.getState();
    void runObsCheck();
    if (obs !== null && obs !== "loading" && !obs.reachable)
      void refreshObsEnv();
  };
  const readStream = () => void useStore.getState().refreshObsStream();
  const watch = () => {
    clearInterval(timer);
    if (document.hidden) return;
    check();
    // The check does not bring the bitrate, which may have changed in OBS while this window was away.
    readStream();
    timer = setInterval(() => {
      check();
      if (!document.hasFocus()) readStream();
    }, EVERY_MS);
  };
  watch();
  document.addEventListener("visibilitychange", watch);
  window.addEventListener("focus", watch);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", watch);
    window.removeEventListener("focus", watch);
  };
}

/** Asks OBS how it is while the window is in sight, except in a live. The store reads it for a start. */
export function useObsWatch() {
  const resting = useStore((s) => isRunning(s.snapshot));
  const silent = useStore(
    ({ obs }) => obs !== null && obs !== "loading" && !obs.reachable,
  );
  useEffect(() => {
    // The process list tells a closed OBS from one that does not answer.
    void useStore.getState().refreshObsEnv();
  }, [silent]);
  useEffect(() => (resting ? undefined : watchObs()), [resting]);
}
