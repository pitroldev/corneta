import { isRunning } from "./liveTargets";
import type { State } from "./store/types";

/** How long the second press of the shortcut has to come, for the live it was asked about. */
export const STOP_CONFIRM_MS = 5_000;

/** The first press of the shortcut in a live. */
export interface StopArmed {
  live: string | null;
  at: number;
}

export type LiveToggle =
  | "start"
  /** One stray press must not end a live, so it only asks for the second one. */
  | "arm"
  | "stop"
  /** Whoever pressed it wanted a live to end, and it already does or did. */
  | null;

/** What a press of the shortcut that starts and ends the live does now. */
export function liveToggle(
  {
    snapshot,
    entering,
    stopping,
    lastOperationId,
  }: Pick<State, "snapshot" | "entering" | "stopping" | "lastOperationId">,
  armed: StopArmed | null,
  now: number,
): LiveToggle {
  const confirming = armed !== null && now - armed.at <= STOP_CONFIRM_MS;
  if (stopping) return null;
  if (!entering && !isRunning(snapshot)) return confirming ? null : "start";
  return confirming && armed.live === lastOperationId ? "stop" : "arm";
}
