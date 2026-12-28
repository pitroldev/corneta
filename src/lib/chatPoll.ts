import type { ChatPoll } from "./types";

export interface PollResult {
  total: number;
  /** Whole percentages in the order of the options. */
  shares: number[];
  /** Position of the option in front; null with no votes or more than one option in front. */
  leader: number | null;
}

/** Platforms report votes, percentages or both. */
export function pollResult(poll: ChatPoll): PollResult {
  const total =
    poll.total ??
    poll.options.reduce((sum, { votes }) => sum + (votes ?? 0), 0);
  const exact = poll.options.map(
    ({ votes, percent }) =>
      percent ?? (total > 0 && votes ? (votes / total) * 100 : 0),
  );
  const top = Math.max(0, ...exact);
  const leader = exact.indexOf(top);
  return {
    total,
    shares: exact.map(Math.round),
    leader: top > 0 && leader === exact.lastIndexOf(top) ? leader : null,
  };
}
