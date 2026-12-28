import { describe, expect, it } from "vitest";
import { pollResult } from "./chatPoll";
import type { ChatPoll } from "./types";

const poll = (
  options: Omit<ChatPoll["options"][number], "label">[],
  total?: number,
): ChatPoll => ({
  id: "poll",
  kind: "poll",
  question: "Which game?",
  options: options.map((one, i) => ({ label: `option ${i}`, ...one })),
  total,
  ended: false,
});

describe("poll result", () => {
  it("counts the votes and points to the option in front", () => {
    expect(
      pollResult(poll([{ votes: 30 }, { votes: 58 }, { votes: 12 }])),
    ).toEqual({ total: 100, shares: [30, 58, 12], leader: 1 });
  });

  it("takes the percentages of a platform that hides the votes", () => {
    expect(pollResult(poll([{ percent: 61.4 }, { percent: 38.6 }]))).toEqual({
      total: 0,
      shares: [61, 39],
      leader: 0,
    });
  });

  it("uses the reported total, which may count votes the options do not", () => {
    expect(pollResult(poll([{ votes: 10 }, { votes: 5 }], 20)).shares).toEqual([
      50, 25,
    ]);
  });

  it("has nobody in front before the first vote or in a tie", () => {
    expect(pollResult(poll([{ votes: 0 }, {}])).leader).toBeNull();
    expect(pollResult(poll([{ votes: 4 }, { votes: 4 }])).leader).toBeNull();
    expect(pollResult(poll([])).leader).toBeNull();
  });

  it("does not call a close race a tie because of rounding", () => {
    expect(pollResult(poll([{ votes: 499 }, { votes: 501 }]))).toMatchObject({
      shares: [50, 50],
      leader: 1,
    });
  });
});
