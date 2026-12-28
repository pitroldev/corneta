import {
  acceptsCodec,
  assumedKbps,
  bandFit,
  effectiveAction,
  estimate,
  renditionKey,
  type EngineEstimate,
  type Source,
} from "./estimates";
import { isVertical, presetOf } from "./platforms";
import {
  cropDraft,
  cropRegions,
  isSplit,
  splitParts,
  type RegionId,
} from "./reframe";
import type {
  AppConfig,
  EncoderInfo,
  EncoderKind,
  EncodingAction,
  EncodingMode,
  ObsStream,
  PlatformId,
  Reframe,
  Target,
  TargetEncoding,
  VideoCodec,
  VideoPreset,
} from "./types";

/** Every mode, in the order the screens show them. */
export const MODES: readonly EncodingMode[] = [
  "passthrough",
  "hybrid",
  "per-platform",
];

/** The size of the picture OBS sends. */
export interface Picture {
  width: number;
  height: number;
  fps: number;
}

export interface QualitySource extends Required<Source> {
  /** Null while this PC cannot tell what OBS sends. */
  picture: Picture | null;
  anyHwAvailable: boolean;
  /** What "automatic" re-encodes with on this PC; null while nobody could look. */
  autoEncoder: EncoderKind | null;
  /** What compresses the picture in OBS; null while nobody can tell. */
  obsEncoder: EncoderKind | null;
  x264Preset: string | null;
  cpuThreads: number;
}

/** What this PC tells of the video going in and out. */
export function sourceOf({
  fromObs,
  stream,
  liveCodec,
  encoders,
  evensVolume,
  cpuThreads,
}: {
  /** Whether OBS is the program in use: what Corneta reads of it says nothing of another one. */
  fromObs: boolean;
  /** Read again whenever the check of OBS changes, so it is never older than `liveCodec`. */
  stream: ObsStream | null;
  liveCodec: VideoCodec | undefined;
  encoders: readonly EncoderInfo[];
  /** Whether Corneta makes the sound again for every destination. */
  evensVolume: boolean;
  cpuThreads: number;
}): QualitySource {
  const sent = fromObs ? stream : null;
  const card = encoders.find((e) => e.available && e.kind !== "software");
  const autoEncoder =
    card?.kind ?? (encoders.length > 0 ? ("software" as const) : null);
  return {
    sourceCodec:
      sent?.videoCodec ?? (fromObs ? liveCodec : undefined) ?? "h264",
    sourceKbps: sent?.kbps ?? null,
    sourceAudioKbps: (evensVolume ? null : sent?.audioKbps) ?? null,
    smartTranscodes: sent?.smartTranscodes ?? [],
    picture: sent,
    anyHwAvailable: encoders.length === 0 || card !== undefined,
    autoEncoder,
    // Left alone, OBS picks NVENC where there is one and x264 elsewhere, whatever the other cards are.
    obsEncoder:
      sent?.encoder ??
      (autoEncoder === null || autoEncoder === "nvenc"
        ? autoEncoder
        : "software"),
    x264Preset: sent?.x264Preset ?? null,
    cpuThreads,
  };
}

/*
 * Scores are VMAF v0.6.1 on a 1080p screen, in the worst moments: the 5th percentile of the frames in the
 * busiest seconds of a game, averaged over eight public 1080p60 recordings. A score is 100 / (1 + loss), and
 * losses add up like independent errors do. `quality.test.ts` holds the measurements behind these numbers.
 */
interface Law {
  /** The bitrate that leaves half of a 1080p60 picture. */
  half: number;
  /** How much less a smaller picture and fewer frames take, as powers of both. */
  size: number;
  rate: number;
  /** How fast more bitrate helps; H.264 halves its loss when the bitrate doubles. */
  slope?: number;
  /** How much of that loss this encoder has. */
  times?: number;
}
interface FirstPass extends Law {
  /** How much of what a game loses is lost by a person talking in its place; it grows with its size, no faster. */
  face: number;
}
/** What OBS sends, from NVENC or from the `veryfast` preset of x264. The face was not measured in HEVC and AV1. */
const SENT = {
  nvenc: { half: 4640, size: 0.31, rate: 0.52, face: 0.33 },
  x264: { half: 6490, size: 0.49, rate: 0.27, face: 0.26 },
  hevc: { half: 3220, size: 0.07, rate: 0.49, slope: 0.76, face: 0.33 },
  av1: { half: 2860, size: 0.04, rate: 0.6, slope: 0.84, face: 0.33 },
} satisfies Record<string, FirstPass>;
/** What each preset of x264 loses next to `veryfast`, the one OBS starts with; `slow` gains nothing over `medium`. */
const PRESETS: Record<string, number> = {
  ultrafast: 1.08,
  superfast: 1.08,
  veryfast: 1,
  faster: 0.74,
  fast: 0.72,
};
const SLOWER_PRESETS = 0.67;
/**
 * What the other cards lose next to NVENC, from the tests Tom's Hardware published in 2023, where every AMD did about
 * the same. Apple's was not in them and counts as x264; VA-API is mostly AMD's.
 */
const NEXT_TO_NVENC: Partial<Record<EncoderKind, number>> = {
  qsv: 1.15,
  amf: 1.65,
  vaapi: 1.65,
  videotoolbox: 1.4,
};
interface SecondPass extends Law {
  /** How much more what OBS had lost shows once the size changes. */
  resized: number;
  /** The plain upright cut is a third of the canvas made larger, which takes fewer bits. */
  upright: number;
  /** What a tighter crop does to its loss, as a power of how much larger it is made. */
  tighter: number;
  /** How much more a canvas under 1080p shows in that cut. */
  soft: number;
}
/** Corneta's own pass. The other graphics cards go through the same filters as x264. */
const REMADE = {
  nvenc: {
    half: 4450,
    size: 0.03,
    rate: 0.77,
    resized: 1.35,
    upright: 0.55,
    tighter: 1,
    soft: 2.3,
  },
  x264: {
    half: 5600,
    size: 0.61,
    rate: 0.51,
    resized: 1.17,
    upright: 0.79,
    tighter: 0.42,
    soft: 1.3,
  },
} satisfies Record<string, SecondPass>;
/** The same for what was already lost before it: in OBS, and to the size of its canvas. */
const TIGHTER = { sent: 1.37, small: 2.3 };
/** The best signal measured out of OBS: an unknown one is not taken for better than this. */
const FINEST = { picture: { width: 1920, height: 1080, fps: 60 }, kbps: 25000 };

/** What a destination is re-encoded to. */
export const presetIn = (target: Target): VideoPreset =>
  target.encoding.preset ?? presetOf(target.platformId).recommended;

export interface Stop {
  id: "eco" | "standard" | "sharp";
  kbps: number;
}

/** The bitrates offered for what is re-encoded, none of them over what the platform takes. */
export function stopsOf(platformId: PlatformId): Stop[] {
  const { recommended, copyLimits } = presetOf(platformId);
  const standard = recommended.videoBitrateKbps;
  const times = (factor: number) => Math.round((standard * factor) / 100) * 100;
  const sharp = Math.min(times(1.4), copyLimits?.maxKbps ?? Infinity);
  return [
    { id: "eco", kbps: times(0.6) },
    { id: "standard", kbps: standard },
    ...(sharp > standard ? [{ id: "sharp" as const, kbps: sharp }] : []),
  ];
}

const area = (p: Picture) => (p.width * p.height) / (1920 * 1080);
const stands = (p: Picture) => p.height > p.width;

const loses = (
  { half, size, rate, slope = 1, times = 1 }: Law,
  p: Picture,
  kbps: number,
) => times * ((half * area(p) ** size * (p.fps / 60) ** rate) / kbps) ** slope;

/** What a picture smaller than 1080p cannot hold, however high its bitrate is. */
const losesToSize = (p: Picture) =>
  stands(p) ? 0 : 0.2 * Math.max(0, 1 / area(p) - 1);

function lawOfObs(source: QualitySource): FirstPass {
  const { sourceCodec, obsEncoder, x264Preset } = source;
  if (sourceCodec === "h264" && obsEncoder === "software")
    return {
      ...SENT.x264,
      times: PRESETS[x264Preset ?? "veryfast"] ?? SLOWER_PRESETS,
    };
  return {
    ...SENT[sourceCodec === "h264" ? "nvenc" : sourceCodec],
    times: obsEncoder ? NEXT_TO_NVENC[obsEncoder] : 1,
  };
}

const lawOfPass = (encoder: EncoderKind | null): SecondPass =>
  encoder === "nvenc"
    ? REMADE.nvenc
    : encoder && NEXT_TO_NVENC[encoder]
      ? {
          ...REMADE.x264,
          half: REMADE.nvenc.half,
          times: NEXT_TO_NVENC[encoder],
        }
      : REMADE.x264;

const scoreOf = (...losses: number[]) => 100 / (1 + Math.hypot(...losses));

/** One H.264 encoder is too far from another to judge it without knowing which one it is. */
const knowsEncoder = ({ sourceCodec, obsEncoder }: QualitySource) =>
  sourceCodec !== "h264" || obsEncoder !== null;

/** The recordings behind the score go from 480p30 to 1080p60, and none was upright. */
const measured = (p: Picture) =>
  !stands(p) && p.height >= 480 && p.height <= 1088 && p.fps <= 61;

/** The round bitrate from which a copy of this picture arrives sharp; null where nothing was measured. */
export function sharpFrom(source: QualitySource): number | null {
  const { picture } = source;
  if (!picture || !measured(picture) || !knowsEncoder(source)) return null;
  const room = (100 / SHARP - 1) ** 2 - losesToSize(picture) ** 2;
  if (room <= 0) return null;
  const { slope = 1, times = 1, ...law } = lawOfObs(source);
  const loss = (Math.sqrt(room) / times) ** (1 / slope);
  return Math.ceil(loses(law, picture, loss) / 500) * 500;
}

/** What the picture of OBS scores as it leaves it. */
const scoreSent = (source: QualitySource, picture: Picture, kbps: number) =>
  measured(picture) && knowsEncoder(source)
    ? scoreOf(loses(lawOfObs(source), picture, kbps), losesToSize(picture))
    : null;

export type Level = 1 | 2 | 3;
/** Below this, the worst moments of at least half of the games measured lose their textures. */
export const HOLDS = 50;
/** From here on, the worst moments of most of them stay close to the original. */
export const SHARP = 67;
/** A smaller difference is hard to see, and the prediction can miss by about as much. */
export const VISIBLE = 6;

const levelOf = (score: number): Level =>
  score >= SHARP ? 3 : score >= HOLDS ? 2 : 1;

/** What goes wrong with the picture whatever its quality is. */
export type Trouble =
  | { kind: "codec"; codec: VideoCodec }
  /** Over what the platform takes, so it may refuse the live. */
  | { kind: "kbps" | "height" | "fps"; max: number }
  /** Not sure while nobody can tell which way up the program sends it. */
  | { kind: "sideways"; sure: boolean }
  | { kind: "stretched" };

/** One destination in one mode: what reaches the platform. */
export interface Arrival {
  target: Target;
  action: EncodingAction;
  /** Null while nobody knows what OBS sends there. */
  out: Picture | null;
  kbps: number | null;
  audioKbps: number;
  /** Who re-encodes it; null for a copy, or while nobody could look at the encoders of this PC. */
  encoder: EncoderKind | null;
  upright: boolean;
  trouble: Trouble | null;
  score: number | null;
  /** What OBS sends is unknown or was never measured, so this is what its best signal would give. */
  atBest: boolean;
}

function overLimits(
  target: Target,
  codec: VideoCodec,
  out: Picture | null,
  kbps: number | null,
): Trouble | null {
  if (!acceptsCodec(target.platformId, codec)) return { kind: "codec", codec };
  const limits = presetOf(target.platformId).copyLimits;
  if (!limits) return null;
  if (kbps !== null && kbps > limits.maxKbps)
    return { kind: "kbps", max: limits.maxKbps };
  if (out && Math.min(out.width, out.height) > limits.maxHeight)
    return { kind: "height", max: limits.maxHeight };
  // NTSC rates such as 59.94 count as the round number, as in the engine.
  if (out && out.fps > limits.maxFps + 0.5)
    return { kind: "fps", max: limits.maxFps };
  return null;
}

function copied(target: Target, source: QualitySource): Arrival {
  // Nobody reads the settings of the separate vertical feed.
  const own = target.encoding.sourceFeed === "vertical";
  const out = own ? null : source.picture;
  const kbps = own ? null : source.sourceKbps;
  const upright = own || (out !== null && stands(out));
  const refused = own
    ? null
    : overLimits(target, source.sourceCodec, out, kbps);
  return {
    target,
    action: "copy",
    out,
    kbps,
    audioKbps:
      (own ? null : source.sourceAudioKbps) ??
      presetIn(target).audioBitrateKbps,
    encoder: null,
    upright,
    trouble:
      refused ??
      (isVertical(target.platformId) && !upright
        ? { kind: "sideways", sure: out !== null }
        : null),
    score: out && kbps ? scoreSent(source, out, kbps) : null,
    atBest: false,
  };
}

/** A part of an upright picture, and how much larger it is made than in the plain cut. */
interface Part {
  id: RegionId;
  larger: number;
}

/** The game, with the camera over it in a split crop. */
function partsOf(reframe: Reframe | undefined, out: Picture): Part[] {
  const plain = ((out.width / out.height) * 9) / 16;
  return cropRegions(cropDraft(reframe), out).map(({ id, w }) => ({
    id,
    larger: plain / w,
  }));
}

/** One way a destination frames the picture. */
interface Framing {
  /** The OBS scene it is for; null for the one every other scene gets. */
  scene: string | null;
  reframe?: Reframe;
}

/** The separate vertical feed skips the crop. */
const framingsOf = ({ encoding }: Target): Framing[] =>
  encoding.sourceFeed === "vertical"
    ? [{ scene: null }]
    : [
        { scene: null, reframe: encoding.reframe },
        ...(encoding.sceneReframes ?? []).map(({ scene, ...reframe }) => ({
          scene,
          reframe,
        })),
      ];

function remade(
  target: Target,
  source: QualitySource,
  framings = framingsOf(target),
): Arrival {
  const { width, height, fps, videoBitrateKbps: kbps } = presetIn(target);
  const out: Picture = { width, height, fps };
  const upright = stands(out);
  const encoder =
    target.encoding.encoder === "auto"
      ? source.autoEncoder
      : target.encoding.encoder;
  const from =
    target.encoding.sourceFeed === "vertical" ? null : source.picture;
  const known = from !== null && source.sourceKbps !== null && measured(from);
  const sent = known
    ? { picture: from, kbps: source.sourceKbps! }
    : { ...FINEST, picture: from && measured(from) ? from : FINEST.picture };
  const sameSize =
    sent.picture.width === width && sent.picture.height === height;
  const first = lawOfObs(source);
  const pass = lawOfPass(encoder);
  const before =
    loses(first, sent.picture, sent.kbps) * (sameSize ? 1 : pass.resized);
  // A repeated frame costs almost as much as a new one, so what counts is the rate it goes out at.
  const again = loses(pass, out, kbps);
  const small = losesToSize(sent.picture);
  const losses = [before, again * pass.upright, small * pass.soft];
  const grows = [TIGHTER.sent, pass.tighter, TIGHTER.small];
  const scoreOfPart = ({ id, larger }: Part) =>
    id === "camera"
      ? scoreOf(first.face * larger * Math.hypot(...losses))
      : scoreOf(...losses.map((loss, i) => loss * larger ** grows[i]));
  // The picture is judged by the scene that blurs first and, with a camera over the game, by its worse part.
  const parts = framings.flatMap(({ reframe }) => partsOf(reframe, out));
  const score = upright
    ? Math.min(...parts.map(scoreOfPart))
    : scoreOf(before, again, Math.max(losesToSize(out), small));
  // Only the upright cut keeps its proportions; the rest is fitted to the size whatever its shape is.
  const stretched =
    !upright &&
    from !== null &&
    Math.abs(from.width / from.height / (width / height) - 1) > 0.02;
  return {
    target,
    action: "transcode",
    out,
    kbps,
    audioKbps: presetIn(target).audioBitrateKbps,
    encoder,
    upright,
    trouble:
      overLimits(target, "h264", out, kbps) ??
      (stretched ? { kind: "stretched" } : null),
    score:
      Math.min(width, height) <= 1088 &&
      fps <= 61 &&
      encoder &&
      knowsEncoder(source)
        ? score
        : null,
    atBest: !known,
  };
}

export function arrive(
  mode: EncodingMode,
  target: Target,
  source: QualitySource,
): Arrival {
  const action = effectiveAction(
    mode,
    target,
    source.sourceCodec,
    source.smartTranscodes,
  );
  return action === "copy" ? copied(target, source) : remade(target, source);
}

/** Which destinations would look visibly better with OBS on the graphics card of this PC, and by how much. */
export function gainsOnCard(
  { mode, arrivals }: ModePlan,
  source: QualitySource,
): { targets: Target[]; from: number; to: number } | null {
  const { picture, sourceKbps, sourceCodec, obsEncoder, autoEncoder } = source;
  if (!picture || !sourceKbps) return null;
  if (sourceCodec !== "h264" || obsEncoder !== "software") return null;
  const card = { ...source, obsEncoder: autoEncoder };
  const gains = arrivals.flatMap(({ target, score: from, trouble }) => {
    const to = arrive(mode, target, card).score;
    return !trouble && from && to && to - from >= VISIBLE
      ? [{ target, from, to }]
      : [];
  });
  const [most] = gains.sort((a, b) => b.to - b.from - (a.to - a.from));
  if (!most) return null;
  const alike = gains.filter((g) => g.from === most.from && g.to === most.to);
  return { ...most, targets: alike.map((g) => g.target) };
}

/** The bitrate from which a copy arrives sharp, and the destinations that still take it at that bitrate. */
export function sharpCopies(
  { mode, arrivals }: ModePlan,
  source: QualitySource,
): { kbps: number; targets: Target[] } | null {
  const kbps = sharpFrom(source);
  if (kbps === null) return null;
  const targets = arrivals
    .map((a) => a.target)
    .filter(
      (target) =>
        takesCopy(mode, target, source) &&
        kbps <= (presetOf(target.platformId).copyLimits?.maxKbps ?? Infinity),
    );
  return targets.length > 0 ? { kbps, targets } : null;
}

/** Whether a destination gets what OBS sends as it is, at least while its bitrate is not too high for it. */
const takesCopy = (
  mode: EncodingMode,
  target: Target,
  { sourceCodec }: QualitySource,
) =>
  target.encoding.sourceFeed !== "vertical" &&
  !isVertical(target.platformId) &&
  acceptsCodec(target.platformId, sourceCodec) &&
  effectiveAction(mode, target, sourceCodec) === "copy";

export interface Weight {
  /** 1 is already too much next to a game. */
  load: number;
  /** Null when nothing is re-encoded. */
  on: "card" | "processor" | "unknown" | null;
}

/**
 * With room for machines slower than the one measured, 1080p60 takes 12% of the encoder of an NVIDIA card,
 * 20% of the others, or 4 threads of the processor. A game notices the processor sooner.
 */
function weigh(arrivals: Arrival[], source: QualitySource): Weight {
  let card = 0;
  let threads = 0;
  let unknown = false;
  const seen = new Set<string>();
  for (const { target, action, encoder, out } of arrivals) {
    if (action === "copy" || !out) continue;
    const key = renditionKey(target, presetIn(target), source.autoEncoder);
    if (seen.has(key)) continue;
    seen.add(key);
    const work = (area(out) * out.fps) / 60;
    unknown ||= encoder === null;
    if (encoder === "software") threads += 0.75 + 3.2 * work;
    else card += (encoder === "nvenc" ? 0.12 : 0.2) * work;
  }
  return {
    load: card / 0.6 + threads / source.cpuThreads / 0.4,
    on: unknown
      ? "unknown"
      : threads > 0
        ? "processor"
        : card > 0
          ? "card"
          : null,
  };
}

export type Heft = "none" | "hardly" | "some" | "heavy" | "over" | "unknown";

export const heftOf = ({ load, on }: Weight): Heft =>
  on === "unknown"
    ? "unknown"
    : load === 0
      ? "none"
      : load < 0.12
        ? "hardly"
        : load < 0.5
          ? "some"
          : load < 1
            ? "heavy"
            : "over";

export interface ModePlan {
  mode: EncodingMode;
  arrivals: Arrival[];
  cost: EngineEstimate;
  weight: Weight;
  fit: ReturnType<typeof bandFit>;
  /** What the upload counts for OBS while a copy goes out and nobody knows its bitrate. */
  assumedKbps: number | null;
  /** More encodes at once than the graphics card is expected to take. */
  tooManySessions: boolean;
}

/** The most OBS can send for none of the copies to be refused or re-encoded, and who sets it. */
export function copyCeiling(
  { mode, arrivals }: ModePlan,
  source: QualitySource,
): { kbps: number; target: Target } | null {
  const capped = arrivals.flatMap(({ target }) => {
    const kbps = presetOf(target.platformId).copyLimits?.maxKbps;
    return kbps && takesCopy(mode, target, source) ? [{ kbps, target }] : [];
  });
  return capped.sort((a, b) => a.kbps - b.kbps)[0] ?? null;
}

/** What the screens know besides the configuration and OBS. */
export interface Limits {
  uploadMbps: number | null;
  /** Simultaneous encodes of the graphics card, or null without a known limit. */
  maxSessions: number | null;
}

function planOf(
  mode: EncodingMode,
  config: AppConfig,
  source: QualitySource,
  limits: Limits,
): ModePlan {
  const inMode = { ...config, mode };
  const arrivals = config.targets
    .filter((target) => target.enabled)
    .map((target) => arrive(mode, target, source));
  const cost = estimate(inMode, source);
  const copies = arrivals.some(
    (a) => a.action === "copy" && a.target.encoding.sourceFeed !== "vertical",
  );
  return {
    mode,
    arrivals,
    cost,
    weight: weigh(arrivals, source),
    fit: bandFit(cost.uploadKbps, limits.uploadMbps),
    assumedKbps:
      copies && source.sourceKbps === null
        ? assumedKbps(inMode, source.sourceCodec)
        : null,
    tooManySessions:
      limits.maxSessions !== null && cost.hwTranscodeCount > limits.maxSessions,
  };
}

/** Everything a destination takes from the upload, sound included, as `estimate` counts it. */
export function wireKbps(
  { assumedKbps: counted }: ModePlan,
  { target, kbps, audioKbps }: Arrival,
): number {
  const own = target.encoding.sourceFeed === "vertical";
  return (
    (kbps ?? (own ? null : counted) ?? presetIn(target).videoBitrateKbps) +
    audioKbps
  );
}

type Plans = Record<EncodingMode, ModePlan>;

/** One destination in one mode, next to what the other modes give it. */
export interface Cell {
  arrival: Arrival;
  level: Level | null;
  /** Points it loses to the best of the three modes; 0 when nobody would see it. */
  lost: number;
  /** Its size and rate, when they are less than what OBS sends. */
  shrunk: { height: number; fps: number } | null;
}

export interface Row {
  targets: Target[];
  cells: Record<EncodingMode, Cell>;
  /** The three modes give the same result. */
  same: boolean;
}

function shrunk({ action, out, upright }: Arrival, from: Picture | null) {
  return action === "transcode" &&
    !upright &&
    out &&
    from &&
    (out.height < from.height || out.fps < from.fps - 1)
    ? { height: out.height, fps: Math.min(out.fps, Math.round(from.fps)) }
    : null;
}

function cellsOf(
  arrivals: Record<EncodingMode, Arrival>,
  source: QualitySource,
): Row["cells"] {
  const good = MODES.map((mode) => arrivals[mode]).filter((a) => !a.trouble);
  const top = Math.max(...good.flatMap((a) => a.score ?? []));
  const rate = (a: Arrival) => shrunk(a, source.picture)?.fps ?? Infinity;
  const cell = (mode: EncodingMode): Cell => {
    const arrival = arrivals[mode];
    const { score, trouble } = arrival;
    const gap = score === null || trouble ? 0 : top - score;
    // Fewer frames show in the action even when each of them is as clean.
    const slower = !trouble && good.some((a) => rate(a) > rate(arrival));
    return {
      arrival,
      level: score === null ? null : levelOf(score),
      lost: gap >= VISIBLE ? gap : slower ? VISIBLE : 0,
      shrunk: shrunk(arrival, source.picture),
    };
  };
  return Object.fromEntries(
    MODES.map((mode) => [mode, cell(mode)]),
  ) as Row["cells"];
}

/** How much worse a cell is than the best of its row, as the screens say it. */
export const behind = ({ lost }: Cell): "little" | "lot" | null =>
  lost >= 2 * VISIBLE ? "lot" : lost > 0 ? "little" : null;

/** Someone asked for a second pass, and what OBS sends would arrive better without it. */
export const betterAsCopy = (
  { target, action, score }: Arrival,
  copy: Arrival,
): boolean =>
  action === "transcode" &&
  target.encoding.hybridOverride === "transcode" &&
  !copy.trouble &&
  score !== null &&
  copy.score !== null &&
  copy.score - score >= VISIBLE;

/**
 * What in the crop of an upright picture makes it arrive visibly worse than it could: its zoom, or a camera that is
 * small in OBS and has to be made much larger.
 */
export interface CropCost {
  what: "zoom" | "camera";
  /** The OBS scene with that crop; null for the one every other scene gets. */
  scene: string | null;
}

export function cropCosts(
  { target, action, upright, score }: Arrival,
  source: QualitySource,
): CropCost | null {
  if (action === "copy" || !upright || score === null) return null;
  const scoreWith = (framing: Framing) =>
    remade(target, source, [framing]).score!;
  const { scene, reframe } = framingsOf(target)
    .map((framing) => ({ ...framing, score: scoreWith(framing) }))
    .reduce((worst, one) => (one.score < worst.score ? one : worst));
  if (!reframe) return null;
  const gains = (change: Partial<Reframe>) =>
    scoreWith({ scene, reframe: { ...reframe, ...change } }) - score >= VISIBLE;
  if (gains({ zoom: 1 })) return { what: "zoom", scene };
  const { top } = splitParts(reframe);
  return isSplit(reframe) && gains({ top: { ...top, zoom: 1 } })
    ? { what: "camera", scene }
    : null;
}

/** Everything a cell says, so destinations that read the same share a row. */
const reads = (cell: Cell) =>
  JSON.stringify([
    cell.arrival.trouble,
    cell.arrival.upright,
    cell.arrival.atBest,
    cell.level,
    behind(cell),
    cell.shrunk,
  ]);

function rowsOf(plans: Plans, source: QualitySource): Row[] {
  const rows = new Map<string, Row>();
  plans.hybrid.arrivals.forEach(({ target }, at) => {
    const cells = cellsOf(
      {
        passthrough: plans.passthrough.arrivals[at],
        hybrid: plans.hybrid.arrivals[at],
        "per-platform": plans["per-platform"].arrivals[at],
      },
      source,
    );
    const read = MODES.map((mode) => reads(cells[mode]));
    const row = rows.get(read.join());
    if (row) row.targets.push(target);
    else
      rows.set(read.join(), {
        targets: [target],
        cells,
        same: read.every((one) => one === read[0]),
      });
  });
  return [...rows.values()];
}

/** Whether nobody could tell the pictures of two modes apart. */
export const sameResult = (rows: Row[], a: EncodingMode, b: EncodingMode) =>
  rows.every(({ cells }) => reads(cells[a]) === reads(cells[b]));

const troubles = (plan: ModePlan) =>
  plan.arrivals.filter((a) => a.trouble).length;

/** How much picture a mode visibly gives up against the best one of each destination. */
const givesUp = (rows: Row[], mode: EncodingMode) =>
  rows.reduce(
    (sum, { targets, cells }) => sum + cells[mode].lost * targets.length,
    0,
  );

/** Pictures re-encoded while a copy would do: they lose something even when nobody knows how much. */
const needless = (rows: Row[], mode: EncodingMode) =>
  rows.reduce((sum, { targets, cells }) => {
    const copyDoes = MODES.some((one) => {
      const { action, trouble } = cells[one].arrival;
      return action === "copy" && !trouble;
    });
    const again = cells[mode].arrival.action === "transcode";
    return sum + (again && copyDoes ? targets.length : 0);
  }, 0);

/** Why a mode is the best one here. */
export type Reason =
  /** Nothing has to be re-encoded. */
  | { kind: "asIs" }
  /** Only these are re-encoded: to stand upright, over a limit, or for no single reason. */
  | { kind: "only"; targets: Target[]; because: "shape" | "limits" | null }
  /** The copies do not fit the upload, and the re-encoded pictures do. */
  | { kind: "internet" }
  /** Smart would not fit the upload once it re-encodes everything it has to. */
  | { kind: "fits" };

/** The line under the name of a mode, true for this configuration. */
export type Note =
  | {
      kind: "refused" | "sideways" | "maybeSideways" | "stretched";
      count: number;
    }
  | { kind: "internet" | "overload" }
  | { kind: "best" }
  | { kind: "same"; as: EncodingMode }
  /** Next to the best one: a picture that is visibly worse, more weight on this PC, both, or no gain at all. */
  | { kind: "worse" | "heavier" | "heavierWorse" | "noBetter" };

export interface Comparison {
  limits: Limits;
  plans: Plans;
  rows: Row[];
  notes: Record<EncodingMode, Note>;
  best: EncodingMode;
  why: Reason;
  /** What Smart copies here and should re-encode; set only when Smart is the best one. */
  redo: Target[];
  /** Smart once those are re-encoded. */
  smart: ModePlan;
  /** What makes a mode that is over the upload fit it, when a lower quality is enough. */
  savings: Record<EncodingMode, Saving | undefined>;
}

/** From the most to the least forgiving when something changes later. */
const PREFERENCE: readonly EncodingMode[] = [
  "hybrid",
  "passthrough",
  "per-platform",
];

export const refuses = (trouble: Trouble | null): boolean =>
  trouble !== null &&
  trouble.kind !== "sideways" &&
  trouble.kind !== "stretched";

const overloads = ({ weight, tooManySessions }: ModePlan) =>
  tooManySessions || heftOf(weight) === "over";

function bestOf(plans: Plans, rows: Row[]): EncodingMode {
  const rank = (mode: EncodingMode) => [
    troubles(plans[mode]),
    Number(plans[mode].fit === "bad"),
    Number(overloads(plans[mode])),
    givesUp(rows, mode),
    needless(rows, mode),
    plans[mode].weight.load,
  ];
  return [...PREFERENCE].sort((a, b) => {
    const [mine, theirs] = [rank(a), rank(b)];
    const at = mine.findIndex((value, i) => value !== theirs[i]);
    return at < 0 ? 0 : mine[at] - theirs[at];
  })[0];
}

function reasonFor(
  { mode, arrivals }: ModePlan,
  { arrivals: copies, fit }: ModePlan,
): Reason {
  const again = copies.filter((_, at) => arrivals[at].action === "transcode");
  if (again.length === 0) return { kind: "asIs" };
  if (mode === "per-platform")
    return { kind: fit === "bad" ? "internet" : "fits" };
  return {
    kind: "only",
    targets: again.map((a) => a.target),
    because: again.every((a) => a.trouble?.kind === "sideways")
      ? "shape"
      : again.every((a) => refuses(a.trouble))
        ? "limits"
        : null,
  };
}

function noteFor(
  mode: EncodingMode,
  plans: Plans,
  rows: Row[],
  best: EncodingMode,
  /** The best mode as it ends up, and what it gives up there. */
  ideal: { load: number; givesUp: number },
): Note {
  const plan = plans[mode];
  const count = (test: (trouble: Trouble) => boolean) =>
    plan.arrivals.filter((a) => a.trouble && test(a.trouble)).length;
  const refused = count(refuses);
  if (refused > 0) return { kind: "refused", count: refused };
  const sideways = count(({ kind }) => kind === "sideways");
  if (sideways > 0)
    return {
      kind: count((one) => one.kind === "sideways" && one.sure)
        ? "sideways"
        : "maybeSideways",
      count: sideways,
    };
  const stretched = count(({ kind }) => kind === "stretched");
  if (stretched > 0) return { kind: "stretched", count: stretched };
  if (plan.fit === "bad") return { kind: "internet" };
  if (overloads(plan)) return { kind: "overload" };
  const twin = PREFERENCE.find(
    (other) =>
      other !== mode &&
      (mode === best || other === best) &&
      sameResult(rows, mode, other) &&
      plans[other].weight.load === plan.weight.load,
  );
  if (twin) return { kind: "same", as: twin };
  if (mode === best) return { kind: "best" };
  const worse = givesUp(rows, mode) > ideal.givesUp;
  if (plan.weight.load > ideal.load)
    return { kind: worse ? "heavierWorse" : "heavier" };
  return { kind: worse ? "worse" : "noBetter" };
}

/** Destinations whose re-encoded bitrate comes down to one of the qualities offered. */
export interface Saving {
  to: Stop["id"];
  targets: Target[];
}

/** The smallest change of settings that settles something. */
export interface Fix {
  mode?: EncodingMode;
  /** Destinations Smart has to re-encode as well. */
  redo?: Target[];
  /** Destinations whose re-encoded bitrate comes down to what the platform takes. */
  lower?: Target[];
  save?: Saving;
}

const kbpsAt = (target: Target, stop: Stop["id"]): number =>
  stopsOf(target.platformId).find(({ id }) => id === stop)!.kbps;

/** The settings a destination ends up with. */
export function encodingAfter(
  target: Target,
  { redo, lower, save }: Fix,
  source: QualitySource,
): TargetEncoding {
  const { encoding } = target;
  if (redo?.includes(target)) {
    const auto = { ...encoding, hybridOverride: undefined };
    const onItsOwn = arrive("hybrid", { ...target, encoding: auto }, source);
    return onItsOwn.action === "transcode"
      ? auto
      : { ...encoding, hybridOverride: "transcode" };
  }
  const videoBitrateKbps = save?.targets.includes(target)
    ? kbpsAt(target, save.to)
    : lower?.includes(target)
      ? presetOf(target.platformId).copyLimits?.maxKbps
      : undefined;
  return videoBitrateKbps
    ? { ...encoding, preset: { ...presetIn(target), videoBitrateKbps } }
    : encoding;
}

/** The best quality at which what is re-encoded leaves room for everything, with some to spare when any does. */
function savingFor(
  { fit, arrivals }: ModePlan,
  fitAfter: (fix: Fix) => ModePlan["fit"],
): Saving | undefined {
  if (fit !== "bad") return undefined;
  const again = arrivals.filter((a) => a.action === "transcode");
  const savings = (["standard", "eco"] as const).map((to) => {
    const save = {
      to,
      targets: again
        .filter(({ target, kbps }) => kbps! > kbpsAt(target, to))
        .map((a) => a.target),
    };
    return { save, fit: fitAfter({ save }) };
  });
  return (
    savings.find((one) => one.fit === "ok") ??
    savings.find((one) => one.fit === "warn")
  )?.save;
}

/** What each mode gives and costs with these destinations and this OBS, and which one to use. */
export function compareQuality(
  config: AppConfig,
  source: QualitySource,
  limits: Limits,
): Comparison {
  const plan = (mode: EncodingMode, of = config) =>
    planOf(mode, of, source, limits);
  const after = (fix: Fix): AppConfig => ({
    ...config,
    targets: config.targets.map((target) => ({
      ...target,
      encoding: encodingAfter(target, fix, source),
    })),
  });
  const plans: Plans = {
    passthrough: plan("passthrough"),
    hybrid: plan("hybrid"),
    "per-platform": plan("per-platform"),
  };
  const rows = rowsOf(plans, source);
  // Smart copies what it was told to, or what OBS hides from it: judge it by what one setting makes of it.
  const redo = plans.hybrid.arrivals
    .filter(
      (a) =>
        a.action === "copy" && a.trouble && !remade(a.target, source).trouble,
    )
    .map((a) => a.target);
  const able: Plans = redo.length
    ? {
        ...plans,
        hybrid: plan("hybrid", after({ redo })),
      }
    : plans;
  const ableRows = redo.length ? rowsOf(able, source) : rows;
  const best = bestOf(able, ableRows);
  const ideal = {
    load: able[best].weight.load,
    givesUp: givesUp(ableRows, best),
  };
  const each = <T>(of: (mode: EncodingMode) => T) =>
    Object.fromEntries(MODES.map((mode) => [mode, of(mode)])) as Record<
      EncodingMode,
      T
    >;
  return {
    limits,
    plans,
    rows,
    best,
    why: reasonFor(able[best], plans.passthrough),
    redo: best === "hybrid" ? redo : [],
    smart: able.hybrid,
    notes: each((mode) => noteFor(mode, plans, rows, best, ideal)),
    savings: each((mode) =>
      savingFor(plans[mode], (fix) => plan(mode, after(fix)).fit),
    ),
  };
}

/** One thing that goes wrong, with the pictures it happens to or that cause it. */
export interface Problem {
  kind: Trouble["kind"] | "internet" | "sessions" | "heavy";
  arrivals: Arrival[];
}

export interface Alert {
  /** Everything one button settles. */
  problems: Problem[];
  /** Null when no setting of Corneta settles it. */
  fix: Fix | null;
}

/** What to set in OBS for these destinations in the mode in use. */
export interface Advice {
  picture: Picture;
  kbps: number;
  /** What the bitrate goes by. */
  because:
    /** The least a platform that gets a copy takes, or suggests where it has no known limit. */
    | { kind: "limit" | "usual"; target: Target }
    /** The copies arrive sharp from there on. */
    | { kind: "sharp" }
    /** The most the upload takes with all of them on. */
    | { kind: "internet" }
    /** Nothing is copied: the better the signal, the better the second pass. */
    | { kind: "signal" };
}

export function adviceFor(
  config: AppConfig,
  source: QualitySource,
  uploadMbps: number | null,
): Advice {
  const on = config.targets.filter((target) => target.enabled);
  // What Smart re-encodes only for being over a limit is a copy again at the bitrate this suggests.
  const copies = on.filter(
    (target) =>
      target.encoding.sourceFeed !== "vertical" &&
      effectiveAction(config.mode, target, source.sourceCodec) === "copy",
  );
  const wide = copies.filter((target) => !isVertical(target.platformId));
  const presets = on.map(presetIn);
  const fps = Math.min(60, Math.max(30, ...presets.map((p) => p.fps)));
  // The same choice as program_resolution in the engine: the upright cut needs a tall canvas too.
  const fullHd =
    on.length === 0 || presets.some((p) => stands(p) || p.height > 720);
  const picture =
    copies.length > 0 && wide.length === 0
      ? { ...presetIn(copies[0]), fps }
      : fullHd
        ? { width: 1920, height: 1080, fps }
        : { width: 1280, height: 720, fps };
  if (copies.length === 0) {
    const [fast, slow] = fullHd ? [12000, 10000] : [8000, 6500];
    return {
      picture,
      kbps: fps >= 60 ? fast : slow,
      because: { kind: "signal" },
    };
  }

  const [held] = (wide.length > 0 ? wide : copies)
    .map((target) => {
      const { copyLimits, recommended } = presetOf(target.platformId);
      return copyLimits
        ? { kind: "limit" as const, target, kbps: copyLimits.maxKbps }
        : {
            kind: "usual" as const,
            target,
            kbps: recommended.videoBitrateKbps,
          };
    })
    .sort((a, b) => a.kbps - b.kbps);
  // The guide goes by the best encoder of this PC, and OBS may be on another one until it is followed.
  const sharp = sharpFrom({
    ...source,
    picture,
    obsEncoder: source.autoEncoder,
    x264Preset: null,
  });
  const wanted = Math.min(sharp ?? Infinity, held.kbps);
  if (uploadMbps !== null) {
    const { uploadKbps } = estimate(config, {
      ...source,
      sourceKbps: wanted,
      smartTranscodes: [],
    });
    const extra = uploadKbps - (uploadMbps * 1000) / 1.2;
    const fits = Math.floor((wanted - extra / copies.length) / 500) * 500;
    // Below that, no bitrate is worth watching: some platform has to go.
    if (extra > 0 && fits >= 2500)
      return { picture, kbps: fits, because: { kind: "internet" } };
  }
  return {
    picture,
    kbps: wanted,
    because:
      wanted < held.kbps
        ? { kind: "sharp" }
        : { kind: held.kind, target: held.target },
  };
}

/** What goes wrong in the mode in use, with one button for all it settles. */
export function alertsOf(
  mode: EncodingMode,
  { plans, best, redo, smart, savings }: Comparison,
): Alert[] {
  const plan = plans[mode];
  const once = (one: EncodingMode) => (one === "hybrid" ? smart : plans[one]);
  const moveTo = (one: EncodingMode): Fix => ({
    mode: one,
    redo: one === "hybrid" ? redo : [],
  });

  const fixFor = ({ kind, arrivals }: Problem): Fix | null => {
    if (kind === "internet") {
      if (mode === "hybrid" && redo.length > 0 && smart.fit !== "bad")
        return { redo };
      if (best !== mode && once(best).fit !== "bad") return moveTo(best);
      const save = savings[mode];
      return save ? { save } : null;
    }
    if (kind === "sessions")
      return mode !== "hybrid" && !smart.tooManySessions
        ? moveTo("hybrid")
        : null;
    if (kind === "heavy")
      return best !== mode && !overloads(once(best)) ? moveTo(best) : null;
    const targets = arrivals.map((a) => a.target);
    if (arrivals[0].action === "transcode" && kind === "kbps")
      return { lower: targets };
    if (mode === "hybrid" && targets.every((target) => redo.includes(target)))
      return { redo };
    const ids = targets.map((target) => target.id);
    const other = [best, ...PREFERENCE].find(
      (one) =>
        one !== mode &&
        once(one).arrivals.every(
          (a) => !a.trouble || !ids.includes(a.target.id),
        ),
    );
    return other ? moveTo(other) : null;
  };

  const problems = new Map<string, Problem>();
  for (const arrival of plan.arrivals) {
    if (!arrival.trouble) continue;
    const { kind } = arrival.trouble;
    const key = `${arrival.action} ${kind}`;
    const problem = problems.get(key) ?? { kind, arrivals: [] };
    problem.arrivals.push(arrival);
    problems.set(key, problem);
  }
  if (plan.fit === "bad")
    problems.set("internet", { kind: "internet", arrivals: plan.arrivals });
  const remade = plan.arrivals.filter((a) => a.action === "transcode");
  if (plan.tooManySessions)
    problems.set("sessions", { kind: "sessions", arrivals: remade });
  else if (overloads(plan))
    problems.set("heavy", { kind: "heavy", arrivals: remade });

  const alerts = new Map<string, Alert>();
  for (const [key, problem] of problems) {
    const fix = fixFor(problem);
    const button = fix
      ? (fix.mode ?? (fix.redo ? "redo" : fix.save ? "save" : "lower"))
      : key;
    const alert = alerts.get(button) ?? { problems: [], fix };
    alert.problems.push(problem);
    alerts.set(button, alert);
  }
  return [...alerts.values()];
}
