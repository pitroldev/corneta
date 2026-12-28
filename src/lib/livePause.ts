import type { EngineSnapshot, TargetState, TargetStatus } from "./types";

/** The pause screen goes in at once, so whoever still has the picture by then was left out of it. */
export const ENTER_PATIENCE_MS = 5_000;
/** It leaves on the next whole picture of OBS, which can be ten seconds away. */
export const RETURN_PATIENCE_MS = 15_000;
/** Each platform tells what it receives every half second, so the first word may be an old one. */
const REPORT_MS = 1_500;

const ON_THE_WAY: ReadonlySet<TargetState> = new Set([
  "connecting",
  "reconnecting",
]);

type Targets = EngineSnapshot["targets"];
type Live = Pick<
  EngineSnapshot,
  "state" | "targets" | "ingestLive" | "forcedBrb" | "brbSince"
>;

/** What viewers get of the main picture of OBS. */
function onScreen(targets: Targets): "picture" | "pause" | "soon" | "nothing" {
  const states = Object.values(targets)
    .filter(({ verticalFeed }) => !verticalFeed)
    .map(({ state }) => state);
  if (states.includes("live")) return "picture";
  if (states.includes("brb")) return "pause";
  return states.some((state) => ON_THE_WAY.has(state)) ? "soon" : "nothing";
}

/**
 * Who stops hearing the streamer during a pause: only the platforms that confirmed its screen. The
 * second canvas of OBS goes straight to its platform, so camera and microphone stay on air there.
 */
export function pauseReach(
  targets: Targets,
  phase: PausePhase,
): {
  /** `null` while nothing is on air. */
  mic: "one" | "all" | "some" | "but" | "none" | "wait" | null;
  /** Camera and microphone are on air here. */
  open: TargetStatus[];
  /** Nobody can tell yet what is on air here. */
  waiting: TargetStatus[];
} {
  const all = Object.values(targets);
  const open = all.filter(({ state }) => state === "live");
  const waiting = all.filter(({ state }) => ON_THE_WAY.has(state));
  // On the way in, who is left out is still to be seen.
  const muted =
    phase === "entering"
      ? 0
      : all.filter(({ state }) => state === "brb").length;
  const mic =
    muted === 0
      ? open.length > 0
        ? "none"
        : waiting.length > 0
          ? "wait"
          : null
      : open.length > 0
        ? "some"
        : waiting.length > 0
          ? "but"
          : muted > 1
            ? "all"
            : "one";
  return { mic, open, waiting };
}

/** OBS stopped sending, and the pause screen covers for it. */
export const coversLoss = (live: Live) =>
  live.state === "live" &&
  live.ingestLive === false &&
  onScreen(live.targets) === "pause";

/** The same, whether something covers for it or viewers are left with the last picture. */
export const lostObs = (live: Live) =>
  coversLoss(live) ||
  (live.state === "live" &&
    live.ingestLive === false &&
    Object.values(live.targets).some(({ state }) => state === "signal-lost"));

/** A pause as this window follows it, from one word of the engine to the next. */
export interface PauseWatch {
  /** When it began. `null` outside one. */
  since: number | null;
  /** The pause screen is on air, and no platform has the main picture of OBS anymore. */
  reached: boolean;
  /** That took too long, and some may never leave it. */
  late: boolean;
  /** When the engine was told to bring the picture back. */
  leavingSince: number | null;
  /** The picture should have been back by now. */
  stuck: boolean;
}
export const NO_PAUSE: PauseWatch = {
  since: null,
  reached: false,
  late: false,
  leavingSince: null,
  stuck: false,
};

export function watchPause(
  watch: PauseWatch,
  live: Live,
  now: number,
): PauseWatch {
  if (live.state !== "live") return NO_PAUSE;
  const screen = onScreen(live.targets);
  if (live.forcedBrb) {
    const same = watch.leavingSince === null;
    const since = live.brbSince ?? (same ? watch.since : null) ?? now;
    const reached = screen === "pause" || (same && watch.reached);
    // One that reconnects gets the pause screen as soon as it is back, however long that takes.
    const late =
      !reached && screen !== "soon" && now - since >= ENTER_PATIENCE_MS;
    return { since, reached, late, leavingSince: null, stuck: false };
  }
  // Without OBS there is no picture to come back to, and that has a warning of its own.
  if (watch.since === null || live.ingestLive === false) return NO_PAUSE;
  const leavingSince = watch.leavingSince ?? now;
  const waited = now - leavingSince;
  const stuck = waited >= RETURN_PATIENCE_MS;
  if (screen === "pause")
    return {
      ...NO_PAUSE,
      since: watch.since,
      reached: true,
      leavingSince,
      stuck,
    };
  const over =
    screen === "picture"
      ? watch.reached || waited >= REPORT_MS
      : screen === "nothing" || stuck;
  return over ? NO_PAUSE : { ...watch, leavingSince };
}

export type PausePhase = "off" | "entering" | "on" | "returning";

export function pausePhase({
  since,
  reached,
  late,
  leavingSince,
  stuck,
}: PauseWatch): PausePhase {
  if (since === null || stuck) return "off";
  if (leavingSince !== null) return "returning";
  return reached || late ? "on" : "entering";
}

/** How the way back went, once the engine was told; `null` while there is no telling. */
export function wayBack(
  watch: PauseWatch,
  live: Live,
): "back" | "stuck" | "noPicture" | "over" | null {
  // The live ended, or someone paused it again.
  if (live.state !== "live" || live.forcedBrb) return "over";
  if (watch.stuck) return "stuck";
  if (watch.since !== null) return null;
  if (coversLoss(live)) return "noPicture";
  return onScreen(live.targets) === "picture" ? "back" : "over";
}

/** "04:12", and "1:04:12" from the first hour on. */
export function pauseTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const clock = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  const hours = Math.floor(seconds / 3600);
  return hours > 0 ? `${hours}:${clock}` : clock;
}
