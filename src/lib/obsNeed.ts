import type { EncoderApp, ObsCheck, ObsEnvironment } from "./types";

/**
 * What still stands between OBS and the live. "opens" and "open" differ in who does it: Corneta,
 * when it may start OBS, or the streamer.
 */
export type ObsNeed =
  | "checking"
  | "ok"
  | "opens"
  | "open"
  | "install"
  | "point"
  | "password"
  | "remote"
  | "retry"
  | "paste";

export interface ObsFacts {
  app: EncoderApp;
  check: ObsCheck | "loading" | null;
  env: ObsEnvironment | null;
  /** The streamer says the server and key were pasted by hand. */
  manual: boolean;
  /** Corneta may open OBS and start it. */
  autoStart: boolean;
}

export function obsNeed({
  app,
  check,
  env,
  manual,
  autoStart,
}: ObsFacts): ObsNeed {
  if (app !== "obs") return manual ? "ok" : "paste";
  if (check === null || check === "loading") return "checking";
  if (check.reachable) {
    // It answers before it finishes loading, and the picture has no size until then.
    if (check.width === 0) return "checking";
    return check.pointingAtCorneta ? "ok" : "point";
  }
  // Only the process list tells a closed OBS from one that does not answer.
  if (env && !env.running) {
    if (env.installed) return autoStart ? "opens" : "open";
    // A portable OBS is not found either, and the streamer already said it is set up.
    if (!manual) return "install";
  }
  if (manual) return "ok";
  if (env?.websocketEnabled === false) return "remote";
  return check.authFailed ? "password" : "retry";
}

/**
 * The last answer holds while OBS is asked again, so the screen does not blink. One that is opening
 * has answered, and nothing that was known of it stands.
 */
export const keepNeed = (
  known: ObsNeed,
  now: ObsNeed,
  check: ObsFacts["check"],
): ObsNeed =>
  now === "checking" && (check === null || check === "loading") ? known : now;

const ASKS: ReadonlySet<ObsNeed> = new Set<ObsNeed>([
  "install",
  "point",
  "password",
  "remote",
  "retry",
  "paste",
]);

/** The picture would not arrive on its own, so GO LIVE asks before waiting for it. */
export const asksAboutObs = (need: ObsNeed) => ASKS.has(need);

/** Nothing to say about OBS before the live. */
export const obsQuiet = (need: ObsNeed) => need === "ok" || need === "checking";
