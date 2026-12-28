import type { Moment } from "./export/moments";
import { globalAtEpoch, pointAtGlobal, type ReplayIndex } from "./replay";
import type { ReportMoment } from "./reportMoments";

/** Which kinds come first, as in the report. */
const KINDS: ReportMoment["kind"][] = [
  "peak",
  "marker",
  "raid",
  "chat",
  "alert",
  "viewers",
];
const MOST = 3;
/** Closer than this, two cuts would show the same scene. */
const APART_MS = 60_000;
/** Or closer than this share of the live, where they are one point on the curve. */
const APART = 0.04;
/** Until then the audience only grows because it is arriving. */
const ARRIVING_MS = 10 * 60_000;

/** The three that tell a live best, in order: one of each kind before a second one of any. */
export function bestMoments(
  moments: readonly ReportMoment[],
  { startedAt, spanMs }: { startedAt: number; spanMs: number },
): ReportMoment[] {
  const apart = Math.max(APART_MS, spanMs * APART);
  const telling = moments.filter(
    ({ kind, t }) => kind !== "viewers" || t - startedAt >= ARRIVING_MS,
  );
  const kinds = KINDS.map((kind) =>
    telling
      .filter((moment) => moment.kind === kind)
      .sort(
        (a, b) =>
          (b.highlight?.score ?? 0) - (a.highlight?.score ?? 0) || a.t - b.t,
      ),
  );
  const ranked = telling.flatMap((_, round) =>
    kinds.flatMap((kind) => kind[round] ?? []),
  );
  const picked: ReportMoment[] = [];
  const crowded: ReportMoment[] = [];
  for (const moment of ranked)
    (picked.some((other) => Math.abs(other.t - moment.t) < apart)
      ? crowded
      : picked
    ).push(moment);
  return [...picked, ...crowded].slice(0, MOST).sort((a, b) => a.t - b.t);
}

/** Where a moment is in the recording; null when nobody recorded it. */
const recordedAt = ({ t, kind }: ReportMoment, replay: ReplayIndex) =>
  globalAtEpoch(replay, t, kind === "marker" ? "next" : "skip");

export const wasRecorded = (moment: ReportMoment, replay: ReplayIndex) =>
  recordedAt(moment, replay) !== null;

/** What the box that cuts the recording takes. */
export const cutMoments = (
  moments: readonly ReportMoment[],
  replay: ReplayIndex,
): Moment[] =>
  moments.flatMap((moment) => {
    const ms = recordedAt(moment, replay);
    return ms === null
      ? []
      : [
          {
            ms,
            kind: moment.kind === "peak" ? "viewers" : moment.kind,
            label: moment.text,
          },
        ];
  });

export interface FramePoint {
  path: string;
  seconds: number;
}

/** The chat answers a scene that is over by then: the stream arrives late, and people type. */
const REACTION_MS = 10_000;

/** The frame that shows a moment. */
export function framePoint(
  moment: ReportMoment,
  replay: ReplayIndex,
): FramePoint | null {
  const at = recordedAt(moment, replay);
  if (at === null) return null;
  const point = pointAtGlobal(
    replay,
    moment.kind === "chat" ? at - REACTION_MS : at,
  );
  return (
    point && {
      path: replay.segments[point.index].path,
      seconds: point.localSec,
    }
  );
}

/** The space between two of the three columns, as a share of the width. */
export const COLUMN_GAP = 0.028;
const COLUMN = (1 - COLUMN_GAP * (MOST - 1)) / MOST;
const columnAt = (column: number) => column * (COLUMN + COLUMN_GAP);

const SEATS = [
  [[]],
  [[0], [1], [2]],
  [
    [0, 1],
    [0, 2],
    [1, 2],
  ],
  [[0, 1, 2]],
];

/** Which column each moment takes, so that it stays near its point. `places` go from 0 to 1, in order. */
export function momentColumns(places: readonly number[]): readonly number[] {
  const far = (columns: readonly number[]) =>
    places.reduce(
      (sum, place, i) =>
        sum + Math.abs(place - columnAt(columns[i]) - COLUMN / 2),
      0,
    );
  return SEATS[places.length].reduce((best, columns) =>
    far(columns) < far(best) ? columns : best,
  );
}

/** The line that ties a moment to its point on the curve. */
export interface Lead {
  /** Where it leaves the moment, as a share of the width. */
  from: number;
  /** The same, as a share of the column of the moment. */
  along: number;
  /** Where the point is. When it is not under its moment, the line turns on its way. */
  to: number;
  /** How many lines turn above this one. */
  lane: number;
}

/** How far from the edge of its column a line that turns starts. */
const INSET = 0.04;

/** One line for each moment, none of which crosses another. */
export function leads(
  places: readonly number[],
  columns: readonly number[],
): Lead[] {
  const lines = places.map((to, i) => {
    const left = columnAt(columns[i]);
    const from =
      to < left
        ? left + INSET
        : to > left + COLUMN
          ? left + COLUMN - INSET
          : to;
    return { from, along: (from - left) / COLUMN, to };
  });
  const toTheLeft = (line: { from: number; to: number }) => line.to < line.from;
  const toTheRight = (line: { from: number; to: number }) =>
    line.to > line.from;
  return lines.map((line, i) => ({
    ...line,
    lane: toTheLeft(line)
      ? lines.slice(0, i).filter(toTheLeft).length
      : toTheRight(line)
        ? lines.slice(i + 1).filter(toTheRight).length
        : 0,
  }));
}
