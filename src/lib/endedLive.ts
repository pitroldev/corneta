import { isRunning, liveTargetRows } from "./liveTargets";
import { wasLive } from "./lives";
import { onPageClock } from "./pageClock";
import type { State } from "./store/types";
import type { EngineSnapshot, LiveSummary, SessionPlatform } from "./types";

/** The live that has just ended, as this window saw it go. */
export interface EndedLive {
  /** Its report, unless the disk refused one. */
  id?: string;
  /** When it reached its first platform. */
  airedAt: number;
  /** For how long, even if the clock of the computer was set meanwhile. */
  airedMs: number;
  endedAt: number;
  /** What the settings called it. */
  title: string;
  /** Where it was going, in the order the streamer arranged. */
  platforms: SessionPlatform[];
  /** It was being recorded until the end. */
  recorded: boolean;
  /** It fell; nobody ended it. */
  dropped: boolean;
  /** It fell and is still open on a platform, so the way back to it holds the screen. */
  wayBack: boolean;
}

/** The live that this news of the engine ends, if any. */
export function endedBy(
  news: EngineSnapshot,
  {
    snapshot,
    targetsSignature,
    config,
  }: Pick<State, "snapshot" | "targetsSignature" | "config">,
  now: number,
): EndedLive | null {
  if (
    snapshot.state !== "live" ||
    snapshot.startedAt === null ||
    isRunning(news)
  )
    return null;
  return {
    id: snapshot.sessionId,
    airedAt: snapshot.startedAt,
    airedMs: performance.now() - onPageClock(snapshot.startedAt),
    endedAt: now,
    title: config?.settings.streamTitle.trim() ?? "",
    platforms: liveTargetRows(targetsSignature, config?.targets ?? []),
    recorded: snapshot.recording ?? false,
    dropped: news.dropped ?? false,
    wayBack: false,
  };
}

export const airedSec = ({ airedMs }: Pick<EndedLive, "airedMs">): number =>
  airedMs / 1000;

/** A test of a few seconds has nothing to tell. */
export const leavesSummary = (ended: EndedLive): boolean =>
  wasLive({ airSec: airedSec(ended) });

/**
 * The live whose summary takes the place of the preparations for the next one. What went wrong
 * comes before it, and so does the way back to a live that fell.
 */
export function endedOnScreen({
  ended,
  snapshot,
  errorClosed,
}: Pick<State, "ended" | "snapshot" | "errorClosed">): EndedLive | null {
  if (!ended || ended.wayBack || !leavesSummary(ended)) return null;
  return snapshot.state === "error" && !errorClosed ? null : ended;
}

export const reportOf = (
  lives: readonly LiveSummary[],
  { id }: Pick<EndedLive, "id">,
): LiveSummary | undefined => lives.find((live) => live.id === id);
