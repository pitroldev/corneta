import { obsQuiet, type ObsNeed } from "./obsNeed";
import type { State } from "./store/types";
import type { EngineState } from "./types";

/** What the bar at the foot of the Live screen talks about before the live. */
export type BarTopic =
  | "starting"
  | "rehearsing"
  | "rehearsed"
  | "failed"
  | "updating"
  | "askObs"
  | "noPlatform"
  | "noKey"
  | "stillOpen"
  | "someNoKey"
  | "obs"
  | "slowInternet"
  | "ready";

export interface BarFacts {
  state: EngineState;
  /** GO LIVE was pressed and the engine has not answered yet. */
  asked: boolean;
  rehearsing: boolean;
  /** The result of a rehearsal is on screen. */
  rehearsed: boolean;
  /** The last start or the last live failed, and the streamer has not closed the message. */
  failed: boolean;
  /** The broadcast of a live that fell is still open on its platform. */
  stillOpen: boolean;
  /** GO LIVE was pressed with an OBS that would not send the picture here. */
  warned: boolean;
  updating: boolean;
  enabled: number;
  /** How many of the enabled platforms still lack something. */
  pending: number;
  obs: ObsNeed;
  upload: "unknown" | "ok" | "warn" | "bad";
}

/** One subject at a time, the most pressing first. */
export function barTopic(facts: BarFacts): BarTopic {
  const { enabled, pending } = facts;
  if (facts.state === "starting") return "starting";
  // The engine refuses a live meanwhile, so nothing is starting.
  if (facts.rehearsing) return "rehearsing";
  if (facts.asked) return "starting";
  // It answers the click on a button of the messages below.
  if (facts.warned && !facts.updating) return "askObs";
  // Starting a live clears the rehearsal, so one still here is newer than the failure.
  if (facts.rehearsed) return "rehearsed";
  if (facts.failed) return "failed";
  if (facts.updating) return "updating";
  if (enabled === 0) return "noPlatform";
  if (pending === enabled) return "noKey";
  if (facts.stillOpen) return "stillOpen";
  if (pending > 0) return "someNoKey";
  if (!obsQuiet(facts.obs)) return "obs";
  return facts.upload === "bad" ? "slowInternet" : "ready";
}

/** How long the mouse has to rest before a new bar answers it. */
const SETTLE_MS = 500;

/**
 * The buttons of the bar take each other's place: GO LIVE comes where Cut the stream was. The
 * second half of a double click was for the button that is gone.
 */
export function strayClicks(topic: BarTopic, cameAt: number) {
  const canStart = topic !== "starting" && topic !== "rehearsing";
  let restsSince = cameAt;
  /** `clicks` is zero when the keyboard or a screen reader clicks. */
  return (clicks: number, now: number): boolean => {
    if (clicks === 0 || now - restsSince >= SETTLE_MS) return false;
    // Insisting on Cut the stream must not go live; insisting on Cancel has to cancel.
    if (canStart) restsSince = now;
    return true;
  };
}

/** The start waits for a picture that nobody but whoever is at the PC can bring. */
export const needsHand = ({
  snapshot,
  obsStart,
}: Pick<State, "snapshot" | "obsStart">): boolean =>
  snapshot.state === "starting" &&
  !snapshot.ingestLive &&
  obsStart !== null &&
  obsStart !== "opening" &&
  obsStart !== "obs-ok";

/** Where a start is, from GO LIVE to the first picture. */
export type StartStep =
  | "entering"
  | "openingObs"
  /** OBS is aimed at another server, so Corneta did not start it. */
  | "elsewhere"
  /** Something is wrong with OBS, and nobody may be sent to its button before that is solved. */
  | "fix"
  /** OBS refused to start. */
  | "refused"
  | "byHand"
  | "late"
  | "picture";

export function startStep({
  ingestLive,
  obsStart,
  late,
  need,
  autoStart,
}: {
  ingestLive: boolean;
  obsStart: State["obsStart"];
  /** The picture is taking longer than it should. */
  late: boolean;
  need: ObsNeed;
  /** Corneta may start OBS. */
  autoStart: boolean;
}): StartStep {
  if (ingestLive) return "picture";
  switch (obsStart) {
    case "obs-elsewhere":
      return "elsewhere";
    case "obs-failed":
    case "obs-refused":
    case "manual":
      if (need === "checking") return "entering";
      if (need === "point" && autoStart) return "elsewhere";
      if (need !== "ok") return "fix";
      return obsStart === "manual" ? "byHand" : "refused";
    case "opening":
      return "openingObs";
    default:
      return late ? "late" : "entering";
  }
}
