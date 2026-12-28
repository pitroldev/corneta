import { describe, expect, it } from "vitest";
import { buildReplayIndex, type ReplaySegment } from "../replay";
import {
  CUT_WINDOWS,
  cutAround,
  cutClock,
  cutLength,
  cutNotice,
  cutSlices,
  cutSlug,
  cutsWith,
  fileName,
  jumpsInside,
  limits,
  MIN_CUT_MS,
  moveCutEnd,
  planCuts,
  resizeCut,
  sessionOf,
  sanitizeClipSlug,
  sameNotice,
  slicesLength,
  suggestedCuts,
  takesAll,
  worstNotice,
} from "./cuts";
import { collectMoments, type Moment } from "./moments";

const T0 = new Date(2026, 9, 18, 20, 0).getTime();

const segment = (
  seg: number,
  t: number,
  durationMs: number,
): ReplaySegment => ({
  seg,
  t,
  path: `S${seg}.mp4`,
  codec: "h264",
  estimated: false,
  syncs: [],
  endT: t + durationMs,
});

const moment = (
  seconds: number,
  label: string,
  kind: Moment["kind"] = "marker",
): Moment => ({ ms: seconds * 1000, kind, label });

const range = (from: number, to: number) => ({
  startMs: from * 1000,
  endMs: to * 1000,
});

describe("where a cut starts and ends", () => {
  const replay = buildReplayIndex([segment(1, T0, 600_000)]);

  it("leans back from a reaction of the chat and forward from everything else", () => {
    const [chat, raid, marked] = planCuts(
      [
        moment(100, "Chat", "chat"),
        moment(200, "Raid", "raid"),
        moment(300, "Clutch"),
      ],
      replay,
    );
    expect(chat).toMatchObject(range(70, 115));
    expect(raid).toMatchObject(range(185, 230));
    expect(marked).toMatchObject(range(285, 330));
  });

  it("stays inside the recording and never gets shorter than the shortest cut", () => {
    const [first, last] = planCuts([moment(2, "A"), moment(599, "B")], replay);
    expect(first).toMatchObject(range(0, 32));
    expect(last).toMatchObject(range(584, 600));
    const short = buildReplayIndex([segment(1, T0, 3_000)]);
    expect(planCuts([moment(1, "A")], short)[0]).toMatchObject(range(0, 3));
  });

  it("does not start in the scene before the recording stopped, nor end in the next one", () => {
    const broken = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 95_000, 60_000),
    ]);
    const [before, after] = planCuts(
      [moment(55, "Before", "chat"), moment(62, "After")],
      broken,
    );
    expect(before).toMatchObject(range(25, 60));
    expect(after).toMatchObject(range(60, 92));
    expect(jumpsInside(broken, before)).toBe(false);
    expect(jumpsInside(broken, range(50, 70))).toBe(true);
    // Files that follow each other are one scene.
    const joined = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 61_000, 60_000),
    ]);
    expect(planCuts([moment(55, "A")], joined)[0]).toMatchObject(range(40, 85));
    expect(jumpsInside(joined, range(50, 70))).toBe(false);
  });

  it("still gives a usable cut to a moment left alone in a second of recording", () => {
    const crumbs = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 95_000, 1_000),
      segment(3, T0 + 200_000, 60_000),
    ]);
    const [cut] = planCuts([moment(60.5, "Crumb")], crumbs);
    expect(cut.endMs - cut.startMs).toBe(MIN_CUT_MS);
    expect(cut.startMs).toBeLessThanOrEqual(60_500);
    expect(cut.endMs).toBeGreaterThan(60_500);
  });

  it("follows the sync offset of the recording", () => {
    const at = (offsetMs: number) => {
      const tuned = buildReplayIndex([segment(1, T0, 120_000)], [], offsetMs);
      const { moments } = collectMoments(
        {
          meta: {
            id: "1",
            startedAt: T0,
            durationSec: 120,
            mode: "hybrid",
            platforms: [],
          },
          samples: [],
          markers: [{ t: T0 + 50_000, label: "Lance" }],
        },
        [],
        tuned,
      );
      return cutSlices(tuned, planCuts(moments, tuned)[0]);
    };
    expect(at(4_000)).toEqual([
      { path: "S1.mp4", startMs: 39_000, endMs: 84_000 },
    ]);
    expect(at(-5_000)).toEqual([
      { path: "S1.mp4", startMs: 30_000, endMs: 75_000 },
    ]);
  });
});

describe("one cut per scene", () => {
  const replay = buildReplayIndex([segment(1, T0, 600_000)]);

  it("joins moments of the same scene under the name someone gave it", () => {
    const cuts = planCuts(
      [
        moment(110, "Raid gigante", "raid"),
        moment(60, "Clutch 1v4"),
        moment(52, "Chat explodiu", "chat"),
      ],
      replay,
    );
    expect(cuts).toHaveLength(2);
    expect(cuts[0]).toMatchObject({
      label: "Clutch 1v4",
      kind: "marker",
      kinds: ["chat", "marker"],
      flags: [52_000, 60_000],
      ...range(37, 90),
    });
    expect(cuts[1]).toMatchObject({ label: "Raid gigante", flags: [110_000] });
    expect(cuts[0].id).not.toBe(cuts[1].id);
  });

  it("keeps apart moments with a stop of the recording between them", () => {
    const broken = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 95_000, 60_000),
    ]);
    const cuts = planCuts([moment(58, "A"), moment(61, "B")], broken);
    expect(cuts.map(({ flags }) => flags)).toEqual([[58_000], [61_000]]);
  });

  it("suggests what was marked, or else what the chat reacted to", () => {
    const others = [moment(20, "Raid", "raid"), moment(100, "Bits", "alert")];
    expect(suggestedCuts(planCuts(others, replay)).size).toBe(0);
    const reacted = [...others, moment(200, "Chat", "chat")];
    expect([...suggestedCuts(planCuts(reacted, replay))]).toEqual(["2"]);
    const marked = planCuts([...reacted, moment(300, "Marker")], replay);
    expect([...suggestedCuts(marked)]).toEqual(["3"]);
    expect([...cutsWith(marked, "chat")]).toEqual(["2"]);
  });

  it("gives every cut a ready-made size around its own moments", () => {
    const [cut] = planCuts([moment(60, "A"), moment(70, "B")], replay);
    const [, , , longest] = CUT_WINDOWS;
    expect(resizeCut(cut, longest, replay)).toEqual({
      ...cut,
      ...range(30, 130),
    });
  });

  it("has nothing to cut without a recording", () => {
    expect(planCuts([moment(1, "A")], buildReplayIndex([]))).toEqual([]);
    expect(planCuts([], replay)).toEqual([]);
  });
});

describe("a cut around an instant of the video", () => {
  const replay = buildReplayIndex([segment(1, T0, 600_000)]);

  it("takes the name and the flags of what was marked in it", () => {
    const moments = [
      moment(80, "Before"),
      moment(92, ""),
      moment(108, "Clutch"),
      moment(118, "Later"),
      moment(101, "Chat", "chat"),
    ];
    expect(cutAround(100_000, moments, replay)).toMatchObject({
      ...range(85, 130),
      label: "Clutch",
      flags: [92_000, 108_000, 118_000],
    });
  });

  it("points at the instant itself when nothing was marked", () => {
    expect(cutAround(100_000, [], replay)).toMatchObject({
      ...range(85, 130),
      label: "",
      flags: [100_000],
    });
    expect(cutAround(5_000, [], buildReplayIndex([]))).toBeNull();
  });
});

describe("moving an end", () => {
  it("keeps the other end and the shortest length", () => {
    const cut = range(20, 60);
    expect(moveCutEnd(cut, "start", 31_400.4, 600_000)).toEqual({
      startMs: 31_400,
      endMs: 60_000,
    });
    expect(moveCutEnd(cut, "start", 59_000, 600_000)).toEqual(range(55, 60));
    expect(moveCutEnd(cut, "end", 21_000, 600_000)).toEqual(range(20, 25));
    expect(moveCutEnd(cut, "start", -9, 600_000)).toEqual(range(0, 60));
    expect(moveCutEnd(cut, "end", 9e9, 600_000)).toEqual(range(20, 600));
  });

  it("reaches both ends of a recording shorter than the shortest cut", () => {
    const whole = range(0, 3);
    expect(moveCutEnd(whole, "start", 2_000, 3_000)).toEqual(whole);
    expect(moveCutEnd(whole, "end", 1_000, 3_000)).toEqual(whole);
  });
});

describe("the files a cut comes from", () => {
  it("takes the end of one file and the start of the next", () => {
    const replay = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 95_000, 60_000),
    ]);
    const slices = cutSlices(replay, range(55, 75));
    expect(slices).toEqual([
      { path: "S1.mp4", startMs: 55_000, endMs: 60_000 },
      { path: "S2.mp4", startMs: 0, endMs: 15_000 },
    ]);
    expect(slicesLength(slices)).toBe(20_000);
    expect(cutSlices(replay, range(60, 70))).toEqual([
      { path: "S2.mp4", startMs: 0, endMs: 10_000 },
    ]);
    expect(cutSlices(replay, range(200, 300))).toEqual([]);
  });

  it("goes straight to the right files of a recording made of many", () => {
    const replay = buildReplayIndex(
      Array.from({ length: 600 }, (_, i) =>
        segment(i + 1, T0 + i * 10_000, 10_000),
      ),
    );
    let reads = 0;
    const count = <T>(items: T[]) =>
      new Proxy(items, {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d+$/.test(key)) reads++;
          return Reflect.get(target, key, receiver);
        },
      });
    const watched = {
      ...replay,
      segments: count(replay.segments),
      starts: count(replay.starts),
    };
    const cuts = planCuts(
      Array.from({ length: 100 }, (_, i) => moment(15 + i * 60, "Cut")),
      watched,
    );
    const slices = cuts.map((cut) => cutSlices(watched, cut));
    expect(slices).toHaveLength(100);
    expect(
      slices.every((one) => one.length === 5 && slicesLength(one) === 45_000),
    ).toBe(true);
    expect(slices[99][0].path).toBe("S595.mp4");
    expect(reads).toBeLessThan(4_000);
  });
});

describe("what someone has to know first", () => {
  const slice = { path: "a.mp4", startMs: 7_300, endMs: 17_300 };
  const calm = {
    slices: [slice],
    upright: false,
    turnable: true,
    onAir: false,
    hdr: false,
    copied: false,
    whole: false,
    jumps: false,
  };

  it("says nothing about a cut that comes out as shown", () => {
    expect(cutNotice(calm)).toBeNull();
    expect(cutNotice({ ...calm, upright: true })).toBeNull();
    expect(cutNotice({ ...calm, slices: [] })).toBeNull();
  });

  it("warns that a copy may miss both marks: on air, when asked for, and when the cut is long", () => {
    expect(cutNotice({ ...calm, onAir: true })).toBe("earlyOnAir");
    expect(cutNotice({ ...calm, copied: true })).toBe("copied");
    const long = { ...slice, endMs: slice.startMs + limits.exactMs + 1 };
    expect(cutNotice({ ...calm, slices: [long] })).toBe("long");
    expect(cutNotice({ ...calm, slices: [long], upright: true })).toBeNull();
    // From the first picture of a file, but not until the last.
    const first = [{ ...slice, startMs: 0 }];
    expect(cutNotice({ ...calm, slices: first, copied: true })).toBe("copied");
  });

  it("warns that a cut of an HDR recording is a copy, whatever was asked", () => {
    expect(cutNotice({ ...calm, hdr: true })).toBe("hdr");
    expect(cutNotice({ ...calm, hdr: true, copied: true })).toBe("hdr");
    expect(cutNotice({ ...calm, hdr: true, onAir: true })).toBe("earlyOnAir");
    expect(cutNotice({ ...calm, hdr: true, upright: true })).toBeNull();
    expect(cutNotice({ ...calm, hdr: true, whole: true })).toBeNull();
  });

  it("tells the most serious of several cuts, and how many it is about", () => {
    expect(worstNotice([])).toBeNull();
    expect(worstNotice([null, null])).toBeNull();
    expect(worstNotice([null, "long", "jump", "long"])).toEqual({
      notice: "long",
      about: [1, 3],
    });
    expect(worstNotice(["jump", "copied", "parts"])).toEqual({
      notice: "parts",
      about: [2],
    });
  });

  it("tells a notice from the same one about other cuts", () => {
    const same = (...lists: Parameters<typeof worstNotice>[0][]) =>
      sameNotice(worstNotice(lists[0]), worstNotice(lists[1]));
    expect(same([null, null], [null, null])).toBe(true);
    expect(same([null, "hdr"], [null, "hdr"])).toBe(true);
    expect(same([null, "hdr"], ["hdr", "hdr"])).toBe(false);
    expect(same([null, null], [null, "hdr"])).toBe(false);
    expect(same(["long", null], ["hdr", null])).toBe(false);
  });

  it("has nothing to warn about the whole recording, unless it is still being made", () => {
    const minute = { totalMs: 60_000 };
    expect(takesAll(minute, range(0, 60))).toBe(true);
    expect(takesAll(minute, range(0, 59.9))).toBe(false);
    expect(takesAll(minute, range(0.1, 60))).toBe(false);
    const all = { ...calm, whole: true, copied: true };
    expect(cutNotice(all)).toBeNull();
    expect(cutNotice({ ...all, onAir: true })).toBe("earlyOnAir");
  });

  it("does not call wide what was recorded upright", () => {
    const only = { ...calm, onAir: true, turnable: false };
    expect(cutNotice(only)).toBe("copiedOnAir");
    expect(cutNotice({ ...only, onAir: false, copied: true })).toBe("copied");
  });

  it("puts what stops the cut before what only changes it", () => {
    const everything = { ...calm, onAir: true, jumps: true };
    expect(cutNotice({ ...everything, upright: true })).toBe("uprightOnAir");
    expect(cutNotice(everything)).toBe("earlyOnAir");
    expect(cutNotice({ ...calm, jumps: true })).toBe("jump");
    const slices = Array(limits.maxParts + 1).fill(slice);
    expect(cutNotice({ ...everything, slices, upright: true })).toBe("parts");
    expect(cutNotice({ ...calm, slices: slices.slice(1) })).toBeNull();
  });
});

describe("names and times", () => {
  it("sanitizes Windows-reserved characters, names, and length limits", () => {
    expect(sanitizeClipSlug('Clutch 1v4: "insano" <top> / \\ | ? *')).toBe(
      "clutch-1v4-insano-top",
    );
    expect(sanitizeClipSlug("CON")).toBe("con-clip");
    expect(sanitizeClipSlug("nul")).toBe("nul-clip");
    expect(sanitizeClipSlug("lpt9")).toBe("lpt9-clip");
    expect(sanitizeClipSlug("   \u0000\u001f   ", "momento")).toBe("momento");
    expect(sanitizeClipSlug("a".repeat(120)).length).toBeLessThanOrEqual(64);
  });

  it("names a file after its moment, first in the folder when it is one of several", () => {
    const cut = {
      label: "Virada na reconexão",
      flags: [426_000],
      ...range(411, 456),
    };
    expect(cutSlug(cut, "corte")).toBe("virada-na-reconexao-00h07m06s");
    expect(cutSlug(cut, "corte", 3)).toBe("03-00h07m06s-virada-na-reconexao");
    expect(cutSlug({ ...cut, label: "🎉" }, "Corte")).toBe("corte-00h07m06s");
    // Pulled away from its moment, it is named after where it starts.
    expect(cutSlug({ ...cut, ...range(430, 460) }, "corte")).toBe(
      "virada-na-reconexao-00h07m10s",
    );
    const long = { ...cut, label: "a".repeat(140) };
    expect(cutSlug(long, "corte")).toHaveLength(64);
    expect(cutSlug(long, "corte", 100)).toHaveLength(64);
  });

  it("finds the name of a file in the path of any system", () => {
    expect(fileName("C:\\Users\\a b\\Videos\\clutch-2.mp4")).toBe(
      "clutch-2.mp4",
    );
    expect(fileName("/home/a/Vídeos/clutch.mp4")).toBe("clutch.mp4");
  });

  it("knows which live a recorded file belongs to", () => {
    expect(sessionOf("D:\\Lives 2026\\1786151052661.mp4")).toBe(
      "1786151052661",
    );
    expect(sessionOf("/tmp/1786151052661.p12.mp4")).toBe("1786151052661");
    expect(sessionOf("/tmp/clutch.mp4")).toBe("");
  });

  it("writes times the same way as the length between them", () => {
    expect(cutClock(425_900)).toBe("07:06");
    expect(cutClock(4_026_000)).toBe("1:07:06");
    expect(cutLength(range(418, 456))).toBe("38 s");
    // 06:58 to 07:36 on the screen is 38 s, whatever the fractions say.
    expect(cutLength({ startMs: 417_600, endMs: 456_400 })).toBe("38 s");
    expect(cutLength(range(0, 72))).toBe("1 min 12 s");
    expect(cutLength(range(0, 120))).toBe("2 min");
    expect(cutLength(range(0, 7_380))).toBe("2 h 3 min");
    expect(cutLength(range(5, 5))).toBe("0 s");
  });
});
