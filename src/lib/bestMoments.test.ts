import { describe, expect, it } from "vitest";
import {
  bestMoments,
  cutMoments,
  framePoint,
  leads,
  momentColumns,
  wasRecorded,
} from "./bestMoments";
import { buildReplayIndex } from "./replay";
import type { Highlight } from "./report";
import type { ReportMoment } from "./reportMoments";

const START = 1_766_700_000_000;
const MIN = 60_000;
const LIVE = { startedAt: START, spanMs: 120 * MIN };

const moment = (
  minute: number,
  kind: ReportMoment["kind"],
  score = 0,
): ReportMoment => {
  const t = START + minute * MIN;
  const id = `${kind}-${minute}`;
  return {
    id,
    t,
    kind,
    text: id,
    ...(kind !== "marker" &&
      kind !== "peak" && {
        highlight: { t, kind, score, reason: id } satisfies Highlight,
      }),
  };
};
const ids = (moments: { id: string }[]) => moments.map(({ id }) => id);

const replay = buildReplayIndex([
  {
    seg: 1,
    t: START,
    path: "one.mp4",
    codec: "h264",
    estimated: false,
    syncs: [],
    endT: START + 60 * MIN,
  },
  {
    seg: 2,
    t: START + 90 * MIN,
    path: "two.mp4",
    codec: "h264",
    estimated: false,
    syncs: [],
    endT: START + 120 * MIN,
  },
]);

describe("the best moments", () => {
  it("are three at most, one of each kind first, told in the order they happened", () => {
    const best = bestMoments(
      [
        moment(15, "viewers", 90),
        moment(20, "chat", 10),
        moment(32, "marker"),
        moment(50, "chat", 80),
        moment(77, "peak"),
        moment(105, "raid", 300),
      ],
      LIVE,
    );
    expect(ids(best)).toEqual(["marker-32", "peak-77", "raid-105"]);
  });

  it("take the strongest of a kind", () => {
    const best = bestMoments(
      [10, 30, 50, 70].map((minute) => moment(minute, "chat", minute % 40)),
      LIVE,
    );
    expect(ids(best)).toEqual(["chat-10", "chat-30", "chat-70"]);
  });

  it("do not count the audience that is only arriving", () => {
    const arriving = [moment(2, "viewers", 90), moment(9, "viewers", 90)];
    expect(bestMoments(arriving, LIVE)).toEqual([]);
    expect(
      ids(bestMoments([...arriving, moment(40, "viewers", 20)], LIVE)),
    ).toEqual(["viewers-40"]);
    // Anything else that early is a moment like any other.
    expect(ids(bestMoments([moment(2, "raid", 300)], LIVE))).toEqual([
      "raid-2",
    ]);
  });

  it("show another scene each, unless there is no other", () => {
    const together = [moment(77, "peak"), moment(78, "raid", 300)];
    expect(
      ids(bestMoments([...together, moment(20, "chat", 5)], LIVE)),
    ).toEqual(["chat-20", "peak-77", "raid-78"]);
    expect(
      ids(
        bestMoments(
          [...together, moment(20, "chat", 5), moment(40, "alert", 1)],
          LIVE,
        ),
      ),
    ).toEqual(["chat-20", "alert-40", "peak-77"]);
    // In a long live, minutes apart is still the same point of the curve.
    expect(
      ids(
        bestMoments(
          [
            moment(300, "peak"),
            moment(312, "raid", 9),
            moment(20, "chat", 5),
            moment(500, "alert", 1),
          ],
          { ...LIVE, spanMs: 720 * MIN },
        ),
      ),
    ).toEqual(["chat-20", "peak-300", "alert-500"]);
  });

  it("are none in a live where nothing stood out", () => {
    expect(bestMoments([], LIVE)).toEqual([]);
  });
});

describe("a moment in the recording", () => {
  it("goes to the cuts with its place in the video", () => {
    const cuts = cutMoments(
      [moment(10, "peak"), moment(75, "raid", 1), moment(100, "chat", 1)],
      replay,
    );
    // The second file comes right after the first, and nobody recorded what came between them.
    expect(cuts).toEqual([
      { ms: 10 * MIN, kind: "viewers", label: "peak-10" },
      { ms: 70 * MIN, kind: "chat", label: "chat-100" },
    ]);
  });

  it("is known not to be there", () => {
    expect(wasRecorded(moment(10, "raid", 1), replay)).toBe(true);
    expect(wasRecorded(moment(75, "raid", 1), replay)).toBe(false);
    expect(wasRecorded(moment(130, "raid", 1), replay)).toBe(false);
    // A mark made while the recording was on its way back belongs to what comes next.
    expect(wasRecorded(moment(75, "marker"), replay)).toBe(true);
  });

  it("is pictured by its own frame, or by what the chat was answering", () => {
    expect(framePoint(moment(100, "raid", 1), replay)).toEqual({
      path: "two.mp4",
      seconds: 600,
    });
    expect(framePoint(moment(100, "chat", 1), replay)).toEqual({
      path: "two.mp4",
      seconds: 590,
    });
    expect(framePoint(moment(0, "chat", 1), replay)?.seconds).toBe(0);
    expect(framePoint(moment(75, "raid", 1), replay)).toBeNull();
  });
});

describe("the columns of the moments", () => {
  it("keep each one near its point, in order", () => {
    expect(momentColumns([])).toEqual([]);
    expect(momentColumns([0.1])).toEqual([0]);
    expect(momentColumns([0.5])).toEqual([1]);
    expect(momentColumns([0.95])).toEqual([2]);
    expect(momentColumns([0.1, 0.9])).toEqual([0, 2]);
    expect(momentColumns([0.6, 0.9])).toEqual([1, 2]);
    expect(momentColumns([0.9, 0.95])).toEqual([1, 2]);
    expect(momentColumns([0.9, 0.95, 0.99])).toEqual([0, 1, 2]);
  });
});

describe("the lines to the curve", () => {
  const path = (places: number[]) => leads(places, momentColumns(places));

  it("go straight down when the point is under its moment", () => {
    for (const { from, to } of path([0.1, 0.5, 0.9])) expect(from).toBe(to);
  });

  it("tell how far along its own column each one leaves", () => {
    const along = (place: number, column: number) =>
      leads([place], [column])[0].along;
    expect(along(0.5, 1)).toBeCloseTo(0.5);
    // The ones that turn leave near the side they turn to, in any column.
    expect(along(0.1, 1)).toBeLessThan(0.2);
    expect(along(0.1, 1)).toBeCloseTo(along(0.1, 2));
    expect(along(0.9, 1)).toBeCloseTo(1 - along(0.1, 1));
  });

  it("never cross each other", () => {
    /** Down from the moment to its lane, along the lane, and down to the point. */
    const pieces = ({ from, to, lane }: ReturnType<typeof leads>[number]) => {
      const turn = 1 + lane;
      return from === to
        ? [{ x: [from, from], y: [0, 9] }]
        : [
            { x: [from, from], y: [0, turn] },
            { x: [Math.min(from, to), Math.max(from, to)], y: [turn, turn] },
            { x: [to, to], y: [turn, 9] },
          ];
    };
    const meet = (a: number[], b: number[]) => a[0] <= b[1] && b[0] <= a[1];
    const steps = [0.01, 0.12, 0.3, 0.34, 0.5, 0.66, 0.7, 0.88, 0.99];
    for (const a of steps)
      for (const b of steps.filter((x) => x > a))
        for (const c of steps.filter((x) => x > b)) {
          const lines = path([a, b, c]).map(pieces);
          lines.forEach((line, i) =>
            lines.slice(i + 1).forEach((other) => {
              const crossed = line.some((p) =>
                other.some((q) => meet(p.x, q.x) && meet(p.y, q.y)),
              );
              expect(crossed, `${a} ${b} ${c}`).toBe(false);
            }),
          );
        }
  });
});
