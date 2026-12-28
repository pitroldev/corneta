import type { ObsAnswer, ObsCheck, ObsEnvironment } from "./types";

/**
 * What became of OBS when the live started. "manual" leaves the last click to the user,
 * "obs-elsewhere" means it would send the picture to another server, so Corneta did not start it,
 * and "obs-failed" that nobody knows what it did.
 */
export type ObsStart =
  "obs-ok" | "obs-refused" | "obs-failed" | "obs-elsewhere" | "manual";

const ANSWERED: Record<ObsAnswer, ObsStart> = {
  done: "obs-ok",
  refused: "obs-refused",
  elsewhere: "obs-elsewhere",
};

/** Null when nobody waited for OBS anymore, and then it got no order. */
export async function askToStart(
  order: () => Promise<ObsAnswer | null>,
): Promise<ObsStart | null> {
  try {
    const answer = await order();
    return answer && ANSWERED[answer];
  } catch {
    return "obs-failed";
  }
}

export interface ObsControls {
  check: () => Promise<ObsCheck>;
  environment: () => Promise<ObsEnvironment | null>;
  open: () => Promise<void>;
  stream: () => Promise<ObsAnswer | null>;
  /** False once nobody waits for OBS anymore, such as after a cancelled start. */
  waiting: () => boolean;
  onOpening: () => void;
  sleep: (ms: number) => Promise<void>;
}

const ANSWER_ATTEMPTS = 30;
const ATTEMPT_GAP_MS = 1_000;

const failed = () => null;

/** Asks OBS to stream, opening it first when it is closed. */
export async function startObs(
  obs: ObsControls,
  /** The user pasted the server and key by hand, so the WebSocket may never answer. */
  byHand: boolean,
): Promise<ObsStart> {
  const stream = async (): Promise<ObsStart> =>
    (obs.waiting() && (await askToStart(obs.stream))) || "manual";
  const answers = !byHand || (await obs.check().catch(failed))?.reachable;
  const first = answers ? await stream() : "manual";
  if (first !== "manual" && first !== "obs-failed") return first;

  const env = await obs.environment().catch(failed);
  if (!env?.installed || env.running || !obs.waiting()) return first;
  obs.onOpening();
  try {
    await obs.open();
  } catch {
    return first;
  }
  if (env.websocketEnabled === false) return "manual";
  for (let attempt = 0; attempt < ANSWER_ATTEMPTS; attempt++) {
    await obs.sleep(ATTEMPT_GAP_MS);
    if (!obs.waiting()) return "manual";
    const check = await obs.check().catch(failed);
    if (check?.authFailed) return "obs-failed";
    // The WebSocket answers before OBS finishes loading; until then the picture has no size.
    if (!check?.reachable || check.width === 0) continue;
    const now = await stream();
    if (now !== "obs-failed") return now;
  }
  return "manual";
}
