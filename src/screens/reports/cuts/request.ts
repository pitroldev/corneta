import { create } from "zustand";
import { cutAround, planCuts, type Cut } from "../../../lib/export/cuts";
import type { Moment, MomentKind } from "../../../lib/export/moments";
import { globalAtEpoch, type ReplayIndex } from "../../../lib/replay";

/** What someone asked to cut: a moment of the live, or the instant the video was showing. */
export type CutRequest =
  { epoch: number; kind: MomentKind; label: string } | { ms: number };

/** The chart and the video ask for a cut, and neither is around the other. */
export const useCutRequest = create<{ request: CutRequest | null }>()(() => ({
  request: null,
}));

export const requestCut = (request: CutRequest | null) =>
  useCutRequest.setState({ request });

/** Null when that instant was not recorded. */
export function requestedCut(
  request: CutRequest,
  marked: readonly Moment[],
  replay: ReplayIndex,
): Cut | null {
  if ("ms" in request) return cutAround(request.ms, marked, replay);
  const { epoch, kind, label } = request;
  const ms = globalAtEpoch(replay, epoch, kind === "marker" ? "next" : "skip");
  return ms === null
    ? null
    : (planCuts([{ ms, kind, label }], replay)[0] ?? null);
}
