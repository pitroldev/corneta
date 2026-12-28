import { sameJson } from "./configOps";
import { encoderApp } from "./encoder";
import { obsQuiet, type ObsNeed } from "./obsNeed";
import { whereTo } from "./readiness";
import type { State } from "./store/types";
import type { RehearsalObs, RehearsalReport, RehearsalTarget } from "./types";

export type RehearsalVerdict =
  "passed" | "passedWithNotes" | "noSignal" | "failed" | "cancelled";

/** Whether a rehearsal of `before` still tells how the live goes. */
export const sameRehearsal = (before: Rehearsed, now: Rehearsed) =>
  sameJson(tried(before), tried(now));

type Rehearsed = Pick<State, "obsEnv"> & Parameters<typeof whereTo>[0];

const tried = (state: Rehearsed) =>
  state.config && [
    whereTo(state),
    state.config.targets,
    state.config.mode,
    state.config.ingest,
    encoderApp(state.config.settings, state.obsEnv),
  ];

const ASKS_STREAMER: ReadonlySet<RehearsalObs> = new Set<RehearsalObs>([
  "elsewhere",
  "refused",
  "unknown",
]);

/** The picture only comes after something the streamer does in OBS. */
export const waitsForStreamer = ({
  signalArrived,
  obs,
}: Pick<RehearsalReport, "signalArrived" | "obs">) =>
  !signalArrived && ASKS_STREAMER.has(obs);

/** What a rehearsal without a picture yet waits for. */
export type RehearsalWait =
  /** Nothing the streamer has to do. */
  | "picture"
  /** The streamer, who has to start the stream in the program. */
  | "byHand"
  /** The same, after solving what is wrong with it: until then, starting it may air the picture. */
  | "fix";

/** Null once the picture arrives. */
export function rehearsalWait(
  report: RehearsalReport | null,
  need: ObsNeed,
  /** The streamer says that the server and key were pasted by hand. */
  pasted: boolean,
): RehearsalWait | null {
  if (report?.signalArrived) return null;
  // An OBS that is closed or aimed elsewhere is asked again and again, and starts once it can.
  if (!report || !waitsForStreamer(report)) return "picture";
  if (!obsQuiet(need)) return "fix";
  return report.obs === "refused" || (report.obs === "unknown" && pasted)
    ? "byHand"
    : "picture";
}

/** A destination the rehearsal actually sent to, as opposed to one it had no private way to test. */
export function rehearsalTested(target: RehearsalTarget): boolean {
  return target.route !== null && target.outcome !== "skipped";
}

export const rehearsalFailed = (target: RehearsalTarget) =>
  rehearsalTested(target) &&
  (target.outcome === "refused" || target.outcome === "failed");

/**
 * One sentence for the whole rehearsal. A warning or a silent signal still passes: the stream got
 * there, and the note says what Corneta or the streamer should adjust.
 */
export function rehearsalVerdict(report: RehearsalReport): RehearsalVerdict {
  if (report.cancelled) return "cancelled";
  if (!report.signalArrived) return "noSignal";
  if (report.targets.some(rehearsalFailed)) return "failed";
  if (
    !report.hasAudio ||
    report.targets.some((t) => rehearsalTested(t) && t.outcome === "warned")
  )
    return "passedWithNotes";
  return "passed";
}
