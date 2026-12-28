import type { PlatformCheckLine } from "./platformCheck";
import type { TargetStatus } from "./types";

/** What the row of a destination says while the live runs. */
export type RowState =
  | "idle"
  | "waiting"
  | "connecting"
  | "reconnecting"
  | "live"
  | "brb"
  | "paused"
  /** OBS stopped sending the picture after the live began. */
  | "noPicture"
  | "failed"
  /** The platform closed the live by its own rules, which is no failure. */
  | "ended"
  /** Frames are being lost right now. */
  | "losing"
  /** It receives the video but does not show the live yet. */
  | "hidden"
  /** The platform warns about the picture it receives. */
  | "warned";

export type RowTone = "ok" | "brass" | "warn" | "bad" | "quiet";

export const ROW_TONE: Record<RowState, RowTone> = {
  idle: "quiet",
  waiting: "quiet",
  connecting: "quiet",
  reconnecting: "warn",
  live: "ok",
  brb: "brass",
  paused: "quiet",
  noPicture: "bad",
  failed: "bad",
  ended: "warn",
  losing: "warn",
  hidden: "warn",
  warned: "warn",
};

export function rowState(
  status: Pick<TargetStatus, "state" | "broadcast"> | undefined,
  {
    losing,
    check,
    fixed,
  }: {
    losing: boolean;
    /** The platform's own word on the live. */
    check: PlatformCheckLine | null;
    /** Corneta already re-encodes it, and the platform may take minutes to notice. */
    fixed: boolean;
  },
): RowState {
  switch (status?.state) {
    case undefined:
    case "idle":
      return "idle";
    case "error":
      return status?.broadcast?.ended ? "ended" : "failed";
    case "signal-lost":
      return "noPicture";
    case "live":
    case "brb":
      if (losing) return "losing";
      if (check?.kind === "notLive") return "hidden";
      if (status?.state === "brb") return "brb";
      return check?.kind === "confirmedWithIssue" && !fixed ? "warned" : "live";
    default:
      return status!.state as RowState;
  }
}

/** Video reaches the platform, so its numbers mean something. */
export const rowFlows = (state: TargetStatus["state"] | undefined) =>
  state === "live" || state === "brb";
