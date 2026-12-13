import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { interpolate, type Vars } from "../i18n/locale";
import { pt, type MessageKey } from "../i18n/pt";
import type { Highlight } from "../report";
import { buildReplayIndex, type ReplaySegment } from "../replay";
import type { SessionMarker, SessionMeta } from "../types";
import { BOM } from "./csv";
import {
  clipSelection,
  collectMoments,
  highlightPreviewEpoch,
  momentsCsv,
  momentsEdl,
  planMomentClips,
  sanitizeClipSlug,
  slicesForGlobalRange,
  youtubeChapters,
  type Moment,
} from "./moments";

const tPt = (key: MessageKey, vars?: Vars) => interpolate(pt[key], vars);
const tEn = (key: MessageKey, vars?: Vars) => interpolate(en[key], vars);

const T0 = new Date(2026, 9, 18, 20, 0).getTime();

const meta: SessionMeta = {
  id: "1",
  startedAt: T0,
  durationSec: 3 * 3600,
  mode: "hybrid",
  platforms: [{ id: "t1", name: "Twitch", platformId: "twitch" }],
};

const highlight = (
  t: number,
  kind: Highlight["kind"],
  reason: string,
): Highlight => ({ t, kind, reason, score: 1 });

const marker = (t: number, label: string): SessionMarker => ({ t, label });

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
  syncs: [
    { t, out: 0 },
    { t: t + durationMs, out: durationMs },
  ],
  endT: t + durationMs,
});

const moment = (
  seconds: number,
  label: string,
  kind: Moment["kind"] = "marker",
): Moment => ({ ms: seconds * 1000, kind, label });

const timeline = (moments: Moment[], durationSec = 3 * 3600) => ({
  base: "live" as const,
  moments,
  durationMs: durationSec * 1000,
});

const csvRows = (csv: string) =>
  (csv.startsWith(BOM) ? csv.slice(BOM.length) : csv).trim().split("\r\n");

it("preselects manual markers, then chat suggestions, leaving other events opt-in", () => {
  const events = [
    moment(10, "Raid", "raid"),
    moment(20, "Bits", "alert"),
    moment(30, "Viewers", "viewers"),
  ];
  expect([...clipSelection(events)]).toEqual([]);
  const automatic = [...events, moment(100, "Reactions", "chat")];
  expect([...clipSelection(automatic)]).toEqual([3]);
  const both = [...automatic, moment(200, "Marker")];
  expect([...clipSelection(both)]).toEqual([4]);
  expect([...clipSelection(both, "chat")]).toEqual([3]);
});

describe("collectMoments", () => {
  it("previews the lead-in to a reaction, respecting the start of a new recording", () => {
    const replay = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 120_000, 60_000),
    ]);
    const preview = (time: number, kind: Highlight["kind"] = "chat") =>
      highlightPreviewEpoch(highlight(T0 + time, kind, "Event"), replay);
    expect(preview(45_000)).toBe(T0 + 15_000);
    expect(preview(45_000, "raid")).toBe(T0 + 45_000);
    expect(preview(80_000)).toBeNull();
    expect(preview(130_000)).toBe(T0 + 120_000);
  });

  it("never moves a chat peak in missing footage to a later scene", () => {
    const replay = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 120_000, 60_000),
    ]);
    const result = collectMoments(
      { meta, markers: [] },
      [
        highlight(T0 + 55_000, "chat", "Before"),
        highlight(T0 + 80_000, "chat", "Missing"),
        highlight(T0 + 135_000, "chat", "After"),
      ],
      replay,
    );
    expect(result.outside).toBe(1);
    const clips = planMomentClips(result.moments, replay, {
      preMs: 30_000,
      postMs: 15_000,
      mergeGapMs: 5000,
    });
    expect(clips.map((c) => c.slices)).toEqual([
      [{ path: "S1.mp4", startMs: 25000, endMs: 60000 }],
      [{ path: "S2.mp4", startMs: 0, endMs: 30000 }],
    ]);
  });

  it("keeps the marker title and timestamp when a reaction came first", () => {
    const replay = buildReplayIndex([segment(1, T0, 120_000)]);
    const clips = planMomentClips(
      [moment(50, "Chat", "chat"), moment(60, "Victory")],
      replay,
      { preMs: 30_000, postMs: 15_000 },
    );
    expect(clips).toMatchObject([
      { label: "Victory", slug: "01-00h01m00s-victory", momentCount: 2 },
    ]);
  });

  it("counts from the stream start when there is no recording", () => {
    const result = collectMoments(
      { meta, markers: [marker(T0 + 90_000, "Momento")] },
      [highlight(T0 + 30_000, "chat", "Chat explodiu (85/min)")],
      null,
    );
    expect(result).toEqual({
      base: "live",
      moments: [
        { ms: 30_000, kind: "chat", label: "Chat explodiu (85/min)" },
        { ms: 90_000, kind: "marker", label: "Momento" },
      ],
      outside: 0,
      durationMs: 3 * 3600 * 1000,
      files: 0,
    });
  });

  it("treats an index without segments as no recording", () => {
    const result = collectMoments(
      { meta, markers: [marker(T0 + 5_000, "Momento")] },
      [],
      buildReplayIndex([]),
    );
    expect(result.base).toBe("live");
    expect(result.moments[0].ms).toBe(5_000);
  });

  it("follows the recording and its sync offset, leaving out unrecorded moments", () => {
    const replay = buildReplayIndex(
      [segment(1, T0 + 20_000, 60_000)],
      [],
      2_000,
    );
    const result = collectMoments(
      { meta, markers: [marker(T0 + 10_000, "Antes de gravar")] },
      [highlight(T0 + 30_000, "raid", "Raid de Ana (+40)")],
      replay,
    );
    expect(result.base).toBe("recording");
    expect(result.moments).toEqual([
      { ms: 12_000, kind: "raid", label: "Raid de Ana (+40)" },
    ]);
    expect(result.outside).toBe(1);
    expect(result.durationMs).toBe(60_000);
    expect(result.files).toBe(1);
  });

  it("lays recording files back to back", () => {
    const replay = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 90_000, 30_000),
    ]);
    const result = collectMoments(
      { meta, markers: [marker(T0 + 100_000, "Depois da queda")] },
      [],
      replay,
    );
    expect(result.moments[0].ms).toBe(70_000);
    expect(result.files).toBe(2);
    expect(result.durationMs).toBe(90_000);
  });

  it("keeps labels on a single line", () => {
    const result = collectMoments(
      { meta, markers: [marker(T0 + 1_000, "  Clutch\r\nabsurdo\t ")] },
      [],
      null,
    );
    expect(result.moments[0].label).toBe("Clutch absurdo");
  });
});

describe("youtubeChapters", () => {
  it("sorts chapters and opens the list at 00:00", () => {
    const result = youtubeChapters(
      timeline([moment(125, "Raid"), moment(40, "Chat", "chat")]),
      tPt,
    );
    expect(result).toEqual({
      ok: true,
      count: 3,
      text: "00:00 Início\n00:40 Chat\n02:05 Raid",
    });
  });

  it("uses the localized opening title", () => {
    const result = youtubeChapters(
      timeline([moment(40, "Chat"), moment(125, "Raid")]),
      tEn,
    );
    expect(result.ok && result.text.split("\n")[0]).toBe("00:00 Start");
  });

  it("turns a moment in the first 10 seconds into the opening chapter", () => {
    const result = youtubeChapters(
      timeline([moment(4, "Começo"), moment(60, "A"), moment(120, "B")]),
      tPt,
    );
    expect(result.ok && result.text).toBe("00:00 Começo\n01:00 A\n02:00 B");
  });

  it("folds moments closer than 10 seconds into the previous chapter", () => {
    const result = youtubeChapters(
      timeline([
        moment(60, "A"),
        moment(65, "B"),
        moment(69.4, "C"),
        moment(70, "D"),
      ]),
      tPt,
    );
    expect(result.ok && result.text).toBe("00:00 Início\n01:00 A\n01:10 D");
  });

  it("refuses fewer than three chapters instead of returning invalid text", () => {
    expect(youtubeChapters(timeline([]), tPt)).toEqual({
      ok: false,
      reason: "tooFew",
    });
    expect(youtubeChapters(timeline([moment(60, "A")]), tPt)).toEqual({
      ok: false,
      reason: "tooFew",
    });
    expect(
      youtubeChapters(timeline([moment(60, "A"), moment(63, "B")]), tPt),
    ).toEqual({ ok: false, reason: "tooFew" });
  });

  it("drops a last chapter shorter than 10 seconds", () => {
    const moments = [moment(60, "A"), moment(120, "B")];
    expect(youtubeChapters(timeline(moments, 125), tPt)).toEqual({
      ok: false,
      reason: "tooFew",
    });
    expect(youtubeChapters(timeline(moments, 130), tPt).ok).toBe(true);
  });

  it("writes hours once a chapter passes the first hour", () => {
    const result = youtubeChapters(
      timeline([moment(600, "A"), moment(3725, "B")]),
      tPt,
    );
    expect(result.ok && result.text).toBe("00:00 Início\n10:00 A\n1:02:05 B");
  });

  it("names a moment by its type when its label is empty", () => {
    const result = youtubeChapters(
      timeline([moment(30, "Chat", "chat"), moment(60, "")]),
      tPt,
    );
    expect(result.ok && result.text.split("\n")[2]).toBe("01:00 marcador");
  });
});

describe("momentsCsv", () => {
  it("uses the pt-BR dialect and names the recording time base", () => {
    const csv = momentsCsv(
      {
        base: "recording",
        moments: [
          moment(3725, "Raid de Zé (+50)", "raid"),
          moment(330.4, "Momento"),
        ],
      },
      { locale: "pt-BR", t: tPt },
    );
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csvRows(csv)).toEqual([
      "tempo_na_gravacao;tipo;descricao",
      "0:05:30;marcador;Momento",
      "1:02:05;raid;Raid de Zé (+50)",
    ]);
  });

  it("uses the English dialect and quotes the active separator", () => {
    const moments = [
      moment(42, "Raid from Ana, Bia (+12)", "raid"),
      moment(50, "Gifts; lots", "alert"),
    ];
    expect(
      csvRows(momentsCsv({ base: "live", moments }, { locale: "en", t: tEn })),
    ).toEqual([
      "stream_time,type,label",
      '0:00:42,raid,"Raid from Ana, Bia (+12)"',
      "0:00:50,alert,Gifts; lots",
    ]);
    expect(
      csvRows(
        momentsCsv({ base: "live", moments }, { locale: "pt-BR", t: tPt }),
      ).slice(1),
    ).toEqual([
      "0:00:42;raid;Raid from Ana, Bia (+12)",
      '0:00:50;alerta;"Gifts; lots"',
    ]);
  });

  it("keeps the spreadsheet formula guard for labels", () => {
    const csv = momentsCsv(
      {
        base: "live",
        moments: [moment(90, "+15 assistindo de uma vez", "viewers")],
      },
      { locale: "pt-BR", t: tPt },
    );
    expect(csvRows(csv)[1]).toBe(
      "0:01:30;audiência;'+15 assistindo de uma vez",
    );
  });
});

describe("momentsEdl", () => {
  const edl = (moments: Moment[], fps?: number) =>
    momentsEdl(
      { moments },
      { title: "corneta-live-2026-10-18-momentos", t: tPt, fps },
    );

  it("writes a CMX 3600 header and one single-frame event per moment", () => {
    expect(edl([moment(5.5, "Momento")]).split("\r\n")).toEqual([
      "TITLE: corneta-live-2026-10-18-momentos",
      "FCM: NON-DROP FRAME",
      "",
      "001  001      V     C        01:00:05:15 01:00:05:16 01:00:05:15 01:00:05:16",
      " |C:ResolveColorBlue |M:Momento |D:1",
      "* LOC: 01:00:05:15 BLUE    Momento",
      "",
    ]);
  });

  it("numbers events in time order and carries timecodes past an hour", () => {
    const lines = edl([
      moment(3725, "Raid de Ana (+40)", "raid"),
      moment(0, "Chat explodiu (85/min)", "chat"),
    ]).split("\r\n");
    expect(lines.filter((line) => /^\d{3} /.test(line))).toEqual([
      "001  001      V     C        01:00:00:00 01:00:00:01 01:00:00:00 01:00:00:01",
      "002  001      V     C        02:02:05:00 02:02:05:01 02:02:05:00 02:02:05:01",
    ]);
    expect(lines).toContain(" |C:ResolveColorPurple |M:Raid de Ana (+40) |D:1");
    expect(lines).toContain(
      "* LOC: 01:00:00:00 YELLOW  Chat explodiu (85/min)",
    );
  });

  it("counts frames at the requested rate", () => {
    const lines = edl([moment(1.5, "Momento")], 25).split("\r\n");
    expect(lines[3]).toBe(
      "001  001      V     C        01:00:01:13 01:00:01:14 01:00:01:13 01:00:01:14",
    );
  });

  it("folds names to ASCII and keeps Resolve's field separator out", () => {
    const lines = edl([
      moment(10, "Raid de Zé | ação 🎉", "raid"),
      moment(20, "🎉🎉"),
    ]).split("\r\n");
    expect(lines).toContain(" |C:ResolveColorPurple |M:Raid de Ze / acao |D:1");
    expect(lines).toContain(" |C:ResolveColorBlue |M:marcador |D:1");
    expect(lines.every((line) => /^[ -~]*$/.test(line))).toBe(true);
  });

  it("merges moments that land on the same frame", () => {
    const lines = edl([
      moment(10, "Momento"),
      moment(10.01, "Chat explodiu (85/min)", "chat"),
    ]).split("\r\n");
    expect(lines.filter((line) => /^\d{3} /.test(line))).toHaveLength(1);
    expect(lines).toContain(
      " |C:ResolveColorBlue |M:Momento / Chat explodiu (85/min) |D:1",
    );
  });
});

describe("batch clip planning", () => {
  it("sanitizes Windows-reserved characters, names, and length limits", () => {
    expect(sanitizeClipSlug('Clutch 1v4: "insano" <top> / \\ | ? *')).toBe(
      "clutch-1v4-insano-top",
    );
    expect(sanitizeClipSlug("CON")).toBe("con-clip");
    expect(sanitizeClipSlug("nul")).toBe("nul-clip");
    expect(sanitizeClipSlug("aux")).toBe("aux-clip");
    expect(sanitizeClipSlug("   \u0000\u001f   ", "momento")).toBe("momento");
    expect(sanitizeClipSlug("a".repeat(120)).length).toBeLessThanOrEqual(64);
  });

  it("maps a clip crossing two segments with a reconnection gap in between", () => {
    const replay = buildReplayIndex([
      segment(1, T0, 60_000),
      segment(2, T0 + 95_000, 60_000),
    ]);
    // Global 55s..75s spans the last 5s of S1 and the first 15s of S2.
    expect(slicesForGlobalRange(replay, 55_000, 75_000)).toEqual([
      { path: "S1.mp4", startMs: 55_000, endMs: 60_000 },
      { path: "S2.mp4", startMs: 0, endMs: 15_000 },
    ]);

    const clips = planMomentClips([moment(60, "Virada na reconexão")], replay, {
      preMs: 15_000,
      postMs: 30_000,
    });
    expect(clips).toHaveLength(1);
    expect(clips[0].slug).toBe("01-00h01m00s-virada-na-reconexao");
    expect(clips[0].slices).toEqual([
      { path: "S1.mp4", startMs: 45_000, endMs: 60_000 },
      { path: "S2.mp4", startMs: 0, endMs: 30_000 },
    ]);
    expect(clips[0].durationMs).toBe(45_000);
  });

  it("keeps the crop identity when removing an earlier clip changes the file number", () => {
    const replay = buildReplayIndex([segment(1, T0, 300_000)]);
    const earlier = moment(60, "Opening");
    const later = moment(200, "Closing");
    const options = { preMs: 15_000, postMs: 30_000 };
    const [, before] = planMomentClips([earlier, later], replay, options);
    const [after] = planMomentClips([later], replay, options);
    expect(after.id).toBe(before.id);
    expect(after.slug).not.toBe(before.slug);
    const [resized] = planMomentClips([later], replay, {
      ...options,
      preMs: 30_000,
    });
    expect(resized.id).not.toBe(after.id);
  });

  it("merges overlapping windows and windows separated by less than mergeGapMs", () => {
    const replay = buildReplayIndex([segment(1, T0, 300_000)]);
    // Moment A at 60s -> [45s, 90s]; Moment B at 110s -> [95s, 140s] (gap 5s <= 10s mergeGapMs).
    // Moment C at 220s -> [205s, 250s] (far away).
    const clips = planMomentClips(
      [
        moment(60, "Clutch 1v4", "marker"),
        moment(110, "Chat explodiu", "chat"),
        moment(220, "Raid gigante", "raid"),
      ],
      replay,
      { preMs: 15_000, postMs: 30_000, mergeGapMs: 10_000 },
    );
    expect(clips).toHaveLength(2);
    expect(clips[0].startGlobalMs).toBe(45_000);
    expect(clips[0].endGlobalMs).toBe(140_000);
    expect(clips[0].momentCount).toBe(2);
    expect(clips[0].kinds).toEqual(["marker", "chat"]);
    expect(clips[1].startGlobalMs).toBe(205_000);
    expect(clips[1].endGlobalMs).toBe(250_000);
    expect(clips[1].slug).toBe("02-00h03m40s-raid-gigante");
  });

  it("applies positive and negative replay offsetMs when collecting and planning clips", () => {
    const posReplay = buildReplayIndex([segment(1, T0, 120_000)], [], 4_000);
    const posTimeline = collectMoments(
      { meta, markers: [marker(T0 + 50_000, "Lance")] },
      [],
      posReplay,
    );
    const posClips = planMomentClips(posTimeline.moments, posReplay, {
      preMs: 10_000,
      postMs: 20_000,
    });
    expect(posClips[0].slices).toEqual([
      { path: "S1.mp4", startMs: 44_000, endMs: 74_000 },
    ]);

    const negReplay = buildReplayIndex([segment(1, T0, 120_000)], [], -5_000);
    const negTimeline = collectMoments(
      { meta, markers: [marker(T0 + 50_000, "Lance")] },
      [],
      negReplay,
    );
    const negClips = planMomentClips(negTimeline.moments, negReplay, {
      preMs: 10_000,
      postMs: 20_000,
    });
    expect(negClips[0].slices).toEqual([
      { path: "S1.mp4", startMs: 35_000, endMs: 65_000 },
    ]);
  });
});

it("seeks directly into long segmented recordings without changing cut boundaries", () => {
  const replay = buildReplayIndex(
    Array.from({ length: 600 }, (_, i) =>
      segment(i + 1, T0 + i * 10000, 10000),
    ),
  );
  let reads = 0;
  function count<T>(xs: T[]) {
    return new Proxy(xs, {
      get(target, key, receiver) {
        if (typeof key === "string" && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
  }
  const clips = planMomentClips(
    Array.from({ length: 100 }, (_, i) => moment(15 + i * 60, "Cut")),
    {
      ...replay,
      segments: count(replay.segments),
      starts: count(replay.starts),
    },
    { preMs: 15000, postMs: 30000, mergeGapMs: 5000 },
  );
  expect(clips).toHaveLength(100);
  expect(
    clips.every((c) => c.slices.length === 5 && c.durationMs === 45000),
  ).toBe(true);
  expect(clips[99].slices[0].path).toBe("S595.mp4");
  expect(reads).toBeLessThan(2500);
});
