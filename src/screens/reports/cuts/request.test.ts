import { describe, expect, it } from "vitest";
import { buildReplayIndex, type ReplaySegment } from "../../../lib/replay";
import { requestedCut } from "./request";

const T0 = new Date(2026, 9, 18, 20, 0).getTime();
const segment = (seg: number, fromS: number, toS: number): ReplaySegment => ({
  seg,
  t: T0 + fromS * 1000,
  path: `S${seg}.mp4`,
  codec: "h264",
  estimated: false,
  syncs: [],
  endT: T0 + toS * 1000,
});
/** Ten minutes, two without recording, and ten more. */
const replay = buildReplayIndex([segment(1, 0, 600), segment(2, 720, 1320)]);

describe("the cut someone asked for", () => {
  it("starts around the moment, with its name", () => {
    const at = { epoch: T0 + 780_000, kind: "chat", label: "KEKW" } as const;
    expect(requestedCut(at, [], replay)).toMatchObject({
      label: "KEKW",
      flags: [660_000],
      startMs: 630_000,
      endMs: 675_000,
    });
  });

  it("starts around what the video was showing, named after the mark in it", () => {
    const mark = { ms: 95_000, kind: "marker", label: "Clutch" } as const;
    expect(requestedCut({ ms: 100_000 }, [mark], replay)).toMatchObject({
      label: "Clutch",
      flags: [95_000],
      startMs: 85_000,
      endMs: 130_000,
    });
    expect(requestedCut({ ms: 300_000 }, [mark], replay)).toMatchObject({
      label: "",
      flags: [300_000],
    });
  });

  it("goes to what comes next when a mark was made while nothing was recorded", () => {
    const epoch = T0 + 660_000;
    const mark = { epoch, kind: "marker", label: "" } as const;
    expect(requestedCut(mark, [], replay)?.flags).toEqual([600_000]);
    expect(requestedCut({ ...mark, kind: "raid" }, [], replay)).toBeNull();
  });
});
