import type { ClipSegmentSlice } from "../api/types";
import type { ReplayIndex } from "../replay";
import limits from "./limits.json";
import {
  REACTION_WINDOW,
  recordingBreaks,
  type Moment,
  type MomentKind,
} from "./moments";

export { limits };

/** A stretch of the recording, in recorded milliseconds. */
export interface CutRange {
  startMs: number;
  endMs: number;
}

export interface Cut extends CutRange {
  id: string;
  label: string;
  /** What its name comes from. */
  kind: MomentKind;
  kinds: readonly MomentKind[];
  /** Where the moments it was made for are. */
  flags: readonly number[];
}

export interface CutWindow {
  preMs: number;
  postMs: number;
}

export type CutEnd = "start" | "end";

export const MIN_CUT_MS = 5_000;
const EVENT_WINDOW: CutWindow = { preMs: 15_000, postMs: 30_000 };
export const CUT_WINDOWS: readonly CutWindow[] = [
  REACTION_WINDOW,
  EVENT_WINDOW,
  { preMs: 20_000, postMs: 40_000 },
  { preMs: 30_000, postMs: 60_000 },
];
/** Moments this close are the same scene, and two cuts would show it twice. */
const SAME_SCENE_MS = 15_000;

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** Shorter recordings than the shortest cut are cut whole. */
const shortest = (totalMs: number) => Math.min(MIN_CUT_MS, totalMs);

function windowAround(
  { totalMs }: ReplayIndex,
  stops: readonly number[],
  flags: readonly number[],
  { preMs, postMs }: CutWindow,
): CutRange {
  const first = clamp(flags[0], 0, totalMs);
  const last = clamp(flags[flags.length - 1], 0, totalMs);
  // Beyond a stop of the recording there is another scene.
  const floor = stops.filter((at) => at <= first).pop() ?? 0;
  const ceiling = stops.find((at) => at > last) ?? totalMs;
  const least = shortest(totalMs);
  const startMs = Math.max(floor, Math.round(first - preMs));
  const endMs = Math.min(ceiling, Math.round(last + postMs));
  if (endMs - startMs >= least) return { startMs, endMs };
  const end = Math.min(totalMs, startMs + least);
  return { startMs: Math.max(0, end - least), endMs: end };
}

/** Reactions arrive after the scene, on top of the delay of the platform. */
const windowOf = (kinds: readonly MomentKind[]) =>
  kinds.every((kind) => kind === "chat") ? REACTION_WINDOW : EVENT_WINDOW;

/** One cut per moment, or per scene when several moments tell the same one. */
export function planCuts(
  moments: readonly Moment[],
  replay: ReplayIndex,
): Cut[] {
  if (!replay.segments.length || replay.totalMs <= 0) return [];
  const stops = recordingBreaks(replay);
  const scenes: Moment[][] = [];
  for (const moment of [...moments].sort((a, b) => a.ms - b.ms)) {
    if (!Number.isFinite(moment.ms)) continue;
    const scene = scenes[scenes.length - 1];
    const before = scene?.[scene.length - 1].ms;
    if (
      before !== undefined &&
      moment.ms - before <= SAME_SCENE_MS &&
      !stops.some((at) => at > before && at <= moment.ms)
    )
      scene.push(moment);
    else scenes.push([moment]);
  }
  return scenes.map((scene, index) => {
    // A name someone gave says more than one the report made up.
    const named = scene.find(({ kind }) => kind === "marker") ?? scene[0];
    const flags = scene.map(({ ms }) => ms);
    const kinds = [...new Set(scene.map(({ kind }) => kind))];
    return {
      id: String(index),
      label: named.label || scene.find(({ label }) => label)?.label || "",
      kind: named.kind,
      kinds,
      flags,
      ...windowAround(replay, stops, flags, windowOf(kinds)),
    };
  });
}

/** A cut around an instant of the video, named after what was marked closest to it. */
export function cutAround(
  ms: number,
  moments: readonly Moment[],
  replay: ReplayIndex,
): Cut | null {
  const [cut] = planCuts([{ ms, kind: "marker", label: "" }], replay);
  if (!cut) return null;
  const marks = moments
    .filter(
      (moment) =>
        moment.kind === "marker" &&
        moment.ms >= cut.startMs &&
        moment.ms <= cut.endMs,
    )
    .sort((a, b) => Math.abs(a.ms - ms) - Math.abs(b.ms - ms));
  if (!marks.length) return cut;
  return {
    ...cut,
    label: marks.find(({ label }) => label)?.label ?? "",
    flags: marks.map((mark) => mark.ms).sort((a, b) => a - b),
  };
}

/** The same cut with a ready-made size around its moments. */
export const resizeCut = (
  cut: Cut,
  window: CutWindow,
  replay: ReplayIndex,
): Cut => ({
  ...cut,
  ...windowAround(replay, recordingBreaks(replay), cut.flags, window),
});

/** The cuts worth saving when nobody chose: what was marked, or else what the chat reacted to. */
export function suggestedCuts(cuts: readonly Cut[]): Set<string> {
  const kind = cuts.some(({ kinds }) => kinds.includes("marker"))
    ? "marker"
    : "chat";
  return cutsWith(cuts, kind);
}

export const cutsWith = (cuts: readonly Cut[], kind: MomentKind) =>
  new Set(cuts.filter(({ kinds }) => kinds.includes(kind)).map(({ id }) => id));

export function moveCutEnd(
  { startMs, endMs }: CutRange,
  end: CutEnd,
  toMs: number,
  totalMs: number,
): CutRange {
  const least = shortest(totalMs);
  return end === "start"
    ? { startMs: clamp(Math.round(toMs), 0, endMs - least), endMs }
    : { startMs, endMs: clamp(Math.round(toMs), startMs + least, totalMs) };
}

/** Whether the recording stopped for a while inside the cut, which then jumps over it. */
export const jumpsInside = (
  replay: ReplayIndex,
  { startMs, endMs }: CutRange,
) => recordingBreaks(replay).some((at) => at > startMs && at < endMs);

/** Whether the cut is the recording from its first picture to its last one. */
export const takesAll = (
  { totalMs }: Pick<ReplayIndex, "totalMs">,
  { startMs, endMs }: CutRange,
) => startMs <= 0 && endMs >= totalMs;

const MIN_SLICE_MS = 100;

/** The parts of the recorded files that make a cut. */
export function cutSlices(
  replay: ReplayIndex,
  range: CutRange,
): ClipSegmentSlice[] {
  if (!replay.segments.length || replay.totalMs <= 0) return [];
  const from = clamp(range.startMs, 0, replay.totalMs);
  const to = clamp(range.endMs, 0, replay.totalMs);
  if (to - from < MIN_SLICE_MS) return [];
  const slices: ClipSegmentSlice[] = [];
  let low = 0;
  let high = replay.starts.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (replay.starts[middle] <= from) low = middle + 1;
    else high = middle;
  }
  for (let i = Math.max(0, low - 1); i < replay.segments.length; i++) {
    const { path, t, endT } = replay.segments[i];
    const at = replay.starts[i];
    if (at >= to) break;
    const startMs = Math.round(Math.max(0, from - at));
    const endMs = Math.round(Math.min(endT - t, to - at));
    if (endMs - startMs >= MIN_SLICE_MS) slices.push({ path, startMs, endMs });
  }
  return slices;
}

export const slicesLength = (slices: readonly ClipSegmentSlice[]) =>
  slices.reduce((sum, { startMs, endMs }) => sum + endMs - startMs, 0);

/** What someone has to know about a cut before spending time on it, the most serious first. */
const NOTICES = [
  "parts",
  "earlyOnAir",
  "copiedOnAir",
  "uprightOnAir",
  "hdr",
  "copied",
  "long",
  "jump",
] as const;

export type CutNotice = (typeof NOTICES)[number];

export function cutNotice({
  slices,
  upright,
  turnable,
  onAir,
  hdr,
  copied,
  whole,
  jumps,
}: {
  slices: readonly ClipSegmentSlice[];
  upright: boolean;
  /** The recording is wide, so it may also come out upright. */
  turnable: boolean;
  /** A live or a rehearsal needs the computer. */
  onAir: boolean;
  /** Encoding it again would wash its colors out, so it is copied whatever was asked. */
  hdr: boolean;
  /** Someone asked for the recorded picture as it is. */
  copied: boolean;
  /** Both ends are the ones of the recording. */
  whole: boolean;
  jumps: boolean;
}): CutNotice | null {
  if (slices.length > limits.maxParts) return "parts";
  // A copy only opens and closes on some of the pictures. A recording still being made has no end.
  const loose = !upright && slices.length > 0 && (onAir || !whole);
  if (onAir && loose) return turnable ? "earlyOnAir" : "copiedOnAir";
  if (onAir && turnable) return "uprightOnAir";
  if (loose && hdr) return "hdr";
  if (loose && copied) return "copied";
  if (loose && slicesLength(slices) > limits.exactMs) return "long";
  return jumps ? "jump" : null;
}

export interface WorstNotice {
  notice: CutNotice;
  /** The cuts it is about, by their places. */
  about: number[];
}

/** Of several cuts, the most serious notice. */
export function worstNotice(
  notices: readonly (CutNotice | null)[],
): WorstNotice | null {
  const notice = NOTICES.find((one) => notices.includes(one));
  if (!notice) return null;
  return {
    notice,
    about: notices.flatMap((one, index) => (one === notice ? [index] : [])),
  };
}

/** Whether both say the same thing of the same cuts. */
export const sameNotice = (a: WorstNotice | null, b: WorstNotice | null) =>
  a?.notice === b?.notice && String(a?.about) === String(b?.about);

/** An upright cut is always encoded again, at the rate that `clips.rs` asks for. */
const UPRIGHT_BYTES_PER_SECOND = 1_020_000;

/** About how big the file will be, from how much the recording takes per second. */
export const cutBytes = (
  slices: readonly ClipSegmentSlice[],
  recordedBytesPerSecond: number,
  upright: boolean,
) =>
  (slicesLength(slices) / 1000) *
  (upright ? UPRIGHT_BYTES_PER_SECOND : recordedBytesPerSecond);

const WINDOWS_RESERVED_NAMES = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const MAX_SLUG_LEN = 64;

/** Keep clip file names safe across Windows filesystems, stripping reserved names and control bytes. */
export function sanitizeClipSlug(
  label: string,
  fallback = "clip",
  maxLen = MAX_SLUG_LEN,
): string {
  const cleaned = label
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const candidate = cleaned.slice(0, maxLen).replace(/-+$/g, "") || fallback;
  return WINDOWS_RESERVED_NAMES.test(candidate)
    ? `${candidate}-clip`
    : candidate;
}

function fileClockStamp(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(total / 3600))}h${two(Math.floor((total % 3600) / 60))}m${two(total % 60)}s`;
}

/** `clutch-1v4-00h07m06s`, or `01-00h07m06s-clutch-1v4` for one of several in a folder. */
export function cutSlug(
  {
    label,
    flags,
    startMs,
    endMs,
  }: Pick<Cut, "label" | "flags" | keyof CutRange>,
  fallback: string,
  order?: number,
): string {
  const stamp = fileClockStamp(
    flags.find((ms) => ms >= startMs && ms <= endMs) ?? startMs,
  );
  const name = (taken: number) =>
    sanitizeClipSlug(
      label,
      sanitizeClipSlug(fallback, "clip", MAX_SLUG_LEN - taken),
      MAX_SLUG_LEN - taken,
    );
  if (order === undefined) return `${name(stamp.length + 1)}-${stamp}`;
  const prefix = `${String(order).padStart(2, "0")}-${stamp}-`;
  return prefix + name(prefix.length);
}

/** The live a recorded file belongs to: `1786151052661.p2.mp4` is one of its parts. */
export const sessionOf = (path: string) =>
  /^\d+(?=(?:\.p\d+)?\.mp4$)/.exec(fileName(path))?.[0] ?? "";

/** The name of a saved file, whichever system wrote its path. */
export const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** `07:06`, or `1:07:06` from the first hour on. */
export function cutClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

/** `38 s`, `1 min 12 s`, `2 h 3 min`: the difference between the two times on the screen. */
export function cutLength({ startMs, endMs }: CutRange): string {
  const total = Math.round(endMs / 1000) - Math.round(startMs / 1000);
  const parts: [number, string][] =
    total >= 3600
      ? [
          [Math.floor(total / 3600), "h"],
          [Math.floor((total % 3600) / 60), "min"],
        ]
      : [
          [Math.floor(total / 60), "min"],
          [total % 60, "s"],
        ];
  const told = parts.filter(([value]) => value > 0);
  return told.length
    ? told.map(([value, unit]) => `${value} ${unit}`).join(" ")
    : "0 s";
}
