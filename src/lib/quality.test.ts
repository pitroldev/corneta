import { describe, expect, it } from "vitest";
import {
  HOLDS,
  MODES,
  SHARP,
  VISIBLE,
  adviceFor,
  alertsOf,
  arrive,
  behind,
  betterAsCopy,
  compareQuality,
  copyCeiling,
  cropCosts,
  encodingAfter,
  gainsOnCard,
  heftOf,
  sharpCopies,
  sharpFrom,
  sourceOf,
  stopsOf,
  wireKbps,
  type Comparison,
  type Fix,
  type Limits,
  type Picture,
  type QualitySource,
} from "./quality";
import { defaultConfig, makeTarget } from "./factory";
import { PLATFORMS } from "./platforms";
import type {
  AppConfig,
  EncoderKind,
  EncodingMode,
  InputFeed,
  ObsStream,
  PlatformId,
  Reframe,
  Target,
  VideoCodec,
} from "./types";

const FULL_HD: Picture = { width: 1920, height: 1080, fps: 60 };

function obs(kbps: number | null, more: Partial<QualitySource> = {}) {
  return {
    sourceCodec: "h264",
    sourceKbps: kbps,
    sourceAudioKbps: null,
    smartTranscodes: [],
    picture: FULL_HD,
    anyHwAvailable: true,
    autoEncoder: "nvenc",
    obsEncoder: "nvenc",
    x264Preset: null,
    cpuThreads: 12,
    ...more,
  } satisfies QualitySource as QualitySource;
}
const NO_CARD = {
  anyHwAvailable: false,
  autoEncoder: "software",
  obsEncoder: "software",
} as const;

/** The same limits the engine compares with, for the sources whose bitrate it can read. */
const readByEngine = (config: AppConfig, source: QualitySource) => ({
  ...source,
  smartTranscodes: config.targets
    .filter((t) => {
      const { trouble } = arrive("passthrough", t, source);
      return trouble && trouble.kind !== "sideways";
    })
    .map((t) => t.id),
});

const setup = (...platforms: PlatformId[]): AppConfig => ({
  ...defaultConfig(),
  mode: "hybrid",
  targets: platforms.map((p) => makeTarget(p)),
});

const FREE: Limits = { uploadMbps: null, maxSessions: 8 };
const compare = (config: AppConfig, source: QualitySource, limits = FREE) =>
  compareQuality(config, source, limits);

const names = (targets: Target[]) => targets.map((t) => t.platformId);
const rowOf = ({ rows }: Comparison, platform: PlatformId) =>
  rows.find((row) => names(row.targets).includes(platform))!;
const levels = (found: Comparison, platform: PlatformId) =>
  MODES.map((mode) => rowOf(found, platform).cells[mode].level);

function apply(config: AppConfig, fix: Fix, source: QualitySource): AppConfig {
  return {
    ...config,
    mode: fix.mode ?? config.mode,
    targets: config.targets.map((target) => ({
      ...target,
      encoding: encodingAfter(target, fix, source),
    })),
  };
}

/**
 * VMAF v0.6.1 of eight 1080p60 game recordings (media.xiph.org, "twitch" set): the 5th percentile of the
 * frames, averaged over the eight. Each pair is a bitrate and its score, `>` is what Corneta re-encodes from
 * it, and an asterisk marks what was measured only to check the model, never to fit it. x264 is on its
 * `veryfast` preset unless another one is named. Upright pictures are
 * the plain cut, a tighter one with its zoom, or the game under a person talking (Johnny and vidyo4, same site),
 * with the height of that camera and both zooms. Those score as the part that arrives worse.
 */
const MEASURED = `
nvenc 1080p60: 2500 33.5, 3000 37.8, 3500 42.1, 4500 48.5, 5000 51.5, 6000 56.2, 7000 60.0*, 8000 63.1, 9000 66.3, 10000 68.4, 12000 71.8, 15000 76.1, 18000 79.3, 25000 83.9
nvenc 1080p30: 2500 43.9, 4000 55.9, 5000 60.9*, 6000 64.9, 7000 67.9, 9000 72.7
nvenc 936p60: 6000 58.3, 9000 66.7
nvenc 900p60: 4500 52.0
nvenc 720p60: 2500 41.2, 4000 51.8, 4500 54.2, 5000 56.1*, 6000 59.7, 8500 66.5, 9000 67.2, 12000 72.1, 18000 77.8
nvenc 720p30: 1500 39.0, 2500 49.5, 4000 59.5, 6000 66.7, 6500 67.5
nvenc 480p30: 1500 38.5, 2500 47.5
x264 1080p60: 2500 28.4, 3500 34.7, 4500 40.5, 5000 43.3*, 6000 48.5, 8000 56.2*, 9000 59.1, 12000 65.3, 13500 68.5, 18000 74.1
x264 1080p30: 4500 44.0, 6000 52.8, 8000 60.3*, 10000 66.5
x264 936p60: 4500 45.5
x264 720p60: 2500 35.8, 4500 48.9, 6000 55.4*, 12000 68.3
x264 720p30: 2500 40.9, 4500 54.5, 6000 61.3*, 9000 69.9
x264/ultrafast 1080p60: 6000 45.9
x264/superfast 1080p60: 3500 32.8, 6000 46.6, 9000 56.4
x264/faster 1080p60: 3500 40.2, 6000 55.9, 9000 65.9
x264/faster 1080p30: 6000 62.0
x264/faster 720p60: 4500 55.9
x264/fast 1080p60: 6000 56.4
x264/medium 1080p60: 3500 43.4, 6000 58.2, 9000 67.4
x264/medium 1080p30: 6000 64.8
x264/medium 720p60: 4500 58.1
x264/slow 1080p60: 3500 43.8, 6000 58.0, 9000 67.2
hevc 1080p60: 3000 48.7, 6000 61.8, 8500 67.5, 9000 68.8, 14000 75.7
hevc 1080p30: 6000 67.7
hevc 720p60: 3000 48.9, 4500 56.2*, 6000 61.1
hevc 720p30: 4000 59.4
av1 1080p60: 3000 51.5, 6000 65.1, 7000 67.8, 9000 72.0, 14000 78.8
av1 1080p30: 3500 62.9*, 5000 69.5
av1 720p60: 3000 50.1, 5000 59.8*, 6500 64.2, 10000 71.1
av1 720p30: 4000 63.3
nvenc 1080p60 3000 > nvenc 1080p60: 6000 36.1, 9000 37.0
nvenc 1080p60 3000 > nvenc 720p30: 4000 32.8
nvenc 1080p60 3000 > nvenc upright30: 3000 31.0
nvenc 1080p60 3000 > x264 upright30: 3000 32.1
nvenc 1080p60 4500 > nvenc 1080p60: 6000 43.6, 9000 45.9
nvenc 1080p60 4500 > nvenc 720p30: 4000 40.2
nvenc 1080p60 4500 > nvenc upright30: 3000 40.7
nvenc 1080p60 4500 > x264 upright30: 3000 42.0
nvenc 1080p60 6000 > nvenc 1080p60: 3600 41.0, 6000 48.5, 8400 51.5, 9000 51.9
nvenc 1080p60 6000 > nvenc 720p30: 4000 45.5
nvenc 1080p60 6000 > nvenc 1080p30: 4500 51.8
nvenc 1080p60 6000 > nvenc upright30: 3000 46.9
nvenc 1080p60 6000 > x264 1080p60: 6000 46.2
nvenc 1080p60 6000 > x264 720p30: 4000 47.3
nvenc 1080p60 6000 > x264 1080p30: 4500 46.1
nvenc 1080p60 6000 > x264 upright30: 3000 47.9
nvenc 1080p60 7000 > nvenc 1080p60: 6000 50.5*
nvenc 1080p60 7000 > nvenc 720p30: 4000 47.7*
nvenc 1080p60 7000 > nvenc upright30: 3000 49.9*
nvenc 1080p60 8000 > nvenc 1080p60: 6000 51.6, 9000 56.3
nvenc 1080p60 8000 > nvenc 720p30: 4000 49.0
nvenc 1080p60 8000 > nvenc upright30: 2500 50.5, 3000 51.8
nvenc 1080p60 8000 > x264 upright30: 2500 49.6, 3000 52.1
nvenc 1080p60 10000 > nvenc 1080p60: 6000 53.9
nvenc 1080p60 10000 > nvenc upright30: 3000 55.6
nvenc 1080p60 12000 > nvenc 1080p60: 3600 44.3, 6000 55.1, 8400 60.3, 9000 61.2
nvenc 1080p60 12000 > nvenc 720p30: 4000 52.9
nvenc 1080p60 12000 > nvenc upright30: 3000 57.8
nvenc 1080p60 12000 > x264 1080p60: 6000 49.6
nvenc 1080p60 12000 > x264 upright30: 3000 57.1
nvenc 1080p60 18000 > nvenc 1080p60: 6000 56.6, 12600 68.9
nvenc 1080p60 18000 > nvenc 1080p30: 4500 60.7
nvenc 1080p60 18000 > nvenc upright30: 1800 53.7, 4200 66.0
nvenc 1080p60 18000 > x264 1080p60: 6000 50.0
nvenc 1080p60 18000 > x264 upright30: 4200 65.4
nvenc 1080p60 25000 > nvenc 1080p60: 6000 57.4, 9000 65.5
nvenc 1080p60 25000 > nvenc 720p30: 4000 57.1
nvenc 1080p60 25000 > nvenc upright30: 3000 64.6
nvenc 1080p60 25000 > x264 1080p60: 6000 50.8
nvenc 1080p60 25000 > x264 upright30: 3000 59.5
nvenc 1080p30 4500 > nvenc 1080p60: 6000 50.6
nvenc 1080p30 4500 > nvenc upright30: 3000 47.5
nvenc 1080p30 5000 > nvenc 1080p60: 6000 52.1*
nvenc 1080p30 6000 > nvenc 1080p60: 6000 54.3, 9000 57.8
nvenc 1080p30 6000 > nvenc 720p30: 4000 48.8
nvenc 1080p30 6000 > nvenc upright30: 3000 52.1
nvenc 936p60 6000 > nvenc 1080p60: 6000 46.3, 9000 50.1
nvenc 720p60 3000 > nvenc upright30: 3000 35.2
nvenc 720p60 3000 > x264 upright30: 3000 38.9
nvenc 720p60 4500 > nvenc 1080p60: 6000 42.7, 9000 46.0
nvenc 720p60 4500 > nvenc upright30: 3000 42.2
nvenc 720p60 4500 > x264 upright30: 3000 46.2
nvenc 720p60 5000 > nvenc 1080p60: 9000 47.2*
nvenc 720p60 5000 > nvenc upright30: 3000 43.8*
nvenc 720p60 6000 > nvenc 1080p60: 6000 45.2, 9000 49.4
nvenc 720p60 6000 > nvenc 720p30: 4000 53.8
nvenc 720p60 6000 > nvenc upright30: 3000 46.5
nvenc 720p60 6000 > x264 1080p60: 6000 46.7
nvenc 720p60 6000 > x264 upright30: 3000 50.7
nvenc 720p60 9000 > nvenc 1080p60: 6000 48.1, 9000 53.8
nvenc 720p60 9000 > nvenc upright30: 2500 50.2, 3000 51.7
nvenc 720p60 9000 > x264 upright30: 3000 54.9
nvenc 720p30 4000 > nvenc upright30: 3000 45.2
nvenc 720p30 4000 > x264 upright30: 3000 49.3
x264 1080p60 6000 > nvenc 1080p60: 6000 42.8
x264 1080p60 6000 > nvenc upright30: 3000 40.0
x264 1080p60 6000 > x264 1080p60: 6000 41.5, 9000 45.0
x264 1080p60 6000 > x264 720p30: 4000 40.6
x264 1080p60 6000 > x264 1080p30: 4500 41.9
x264 1080p60 6000 > x264 upright30: 3000 40.9
x264 1080p60 8000 > nvenc 1080p60: 6000 47.2*
x264 1080p60 8000 > x264 upright30: 3000 46.1*
x264 1080p60 12000 > nvenc 1080p60: 6000 51.3
x264 1080p60 12000 > nvenc 720p30: 4000 49.8
x264 1080p60 12000 > nvenc upright30: 3000 53.1
x264 1080p60 12000 > x264 1080p60: 6000 47.2, 9000 54.4
x264 1080p60 12000 > x264 upright30: 3000 51.3
x264 1080p30 6000 > x264 upright30: 3000 42.4
x264 1080p30 8000 > x264 1080p60: 6000 48.2*
x264 720p60 4500 > nvenc upright30: 3000 38.0
x264 720p60 4500 > x264 1080p60: 6000 40.8, 9000 44.7
x264 720p60 4500 > x264 upright30: 3000 41.3
x264 720p60 6000 > x264 1080p60: 9000 49.3*
x264 720p60 6000 > x264 upright30: 3000 45.7*
x264 720p60 9000 > x264 1080p60: 6000 47.0
hevc 1080p60 6000 > nvenc 1080p60: 6000 50.7, 9000 55.2
hevc 1080p60 6000 > nvenc 720p30: 4000 48.2
hevc 1080p60 6000 > nvenc upright30: 3000 50.5
hevc 1080p60 12000 > nvenc 1080p60: 6000 55.3
hevc 1080p60 12000 > nvenc 720p30: 4000 53.1
hevc 1080p60 12000 > nvenc upright30: 3000 58.1
hevc 720p60 4500 > nvenc 1080p60: 6000 42.9*
av1 1080p60 6000 > nvenc 1080p60: 6000 52.0, 9000 57.3
av1 1080p60 6000 > nvenc upright30: 3000 54.0
av1 1080p60 12000 > nvenc 1080p60: 6000 55.2
av1 720p60 6500 > nvenc upright30: 3000 51.0
nvenc 1080p60 6000 > nvenc upright30 0.35+0.14+1: 3000 50.8
nvenc 1080p60 6000 > nvenc upright30 0.35+0.2+1: 3000 61.3
nvenc 1080p60 6000 > nvenc upright30 0.35+0.35+1: 3000 64.4*
nvenc 1080p60 6000 > nvenc upright30 0.4+0.25+0.6: 3000 48.9*
nvenc 1080p60 6000 > nvenc upright30 0.45: 3000 24.7
nvenc 1080p60 6000 > nvenc upright30 0.5+0.3+0.8: 3000 60.2
nvenc 1080p60 6000 > nvenc upright30 0.7: 3000 35.3
nvenc 1080p60 6000 > x264 upright30 0.35+0.14+1: 3000 50.9
nvenc 1080p60 6000 > x264 upright30 0.35+0.2+1: 3000 58.1*
nvenc 1080p60 6000 > x264 upright30 0.35+0.35+1: 3000 60.3*
nvenc 1080p60 6000 > x264 upright30 0.4+0.25+0.6: 3000 46.3*
nvenc 1080p60 6000 > x264 upright30 0.45: 3000 28.2
nvenc 1080p60 6000 > x264 upright30 0.5+0.3+0.8: 3000 58.9*
nvenc 1080p60 6000 > x264 upright30 0.7: 3000 37.1
nvenc 1080p60 9000 > nvenc upright30 0.3+0.16+0.75: 3000 57.5*
nvenc 1080p60 9000 > nvenc upright30 0.4+0.17+0.9: 3000 59.4*
nvenc 1080p60 9000 > x264 upright30 0.3+0.16+0.75: 3000 54.6*
nvenc 1080p60 9000 > x264 upright30 0.4+0.17+0.9: 3000 59.6*
nvenc 1080p60 12000 > nvenc upright30 0.35+0.35+1: 3000 73.4*
nvenc 1080p60 12000 > nvenc upright30 0.4+0.25+0.6: 3000 62.0*
nvenc 1080p60 12000 > nvenc upright30 0.5+0.3+0.8: 3000 70.8
nvenc 1080p60 12000 > nvenc upright30 0.55: 3000 40.6*
nvenc 1080p60 12000 > nvenc upright30 0.85: 3000 52.2*
nvenc 1080p60 12000 > x264 upright30 0.35+0.35+1: 3000 65.3*
nvenc 1080p60 12000 > x264 upright30 0.4+0.25+0.6: 3000 57.4*
nvenc 1080p60 12000 > x264 upright30 0.5+0.3+0.8: 3000 65.8*
nvenc 1080p60 12000 > x264 upright30 0.55: 3000 44.1*
nvenc 1080p60 12000 > x264 upright30 0.85: 3000 51.9*
nvenc 1080p60 25000 > nvenc upright30 0.45: 3000 44.7
nvenc 1080p60 25000 > nvenc upright30 0.7: 3000 56.0
nvenc 1080p60 25000 > x264 upright30 0.45: 3000 48.1
nvenc 1080p60 25000 > x264 upright30 0.7: 3000 54.7
nvenc 720p60 6000 > nvenc upright30 0.45: 3000 18.8
nvenc 720p60 6000 > nvenc upright30 0.7: 3000 32.7
nvenc 720p60 6000 > x264 upright30 0.45: 3000 24.2
nvenc 720p60 6000 > x264 upright30 0.7: 3000 37.3
x264 1080p60 6000 > nvenc upright30 0.35+0.14+1: 3000 52.2
x264 1080p60 6000 > nvenc upright30 0.35+0.2+1: 3000 54.5*
x264 1080p60 6000 > nvenc upright30 0.35+0.35+1: 3000 56.0*
x264 1080p60 6000 > nvenc upright30 0.4+0.25+0.6: 3000 38.7*
x264 1080p60 6000 > nvenc upright30 0.5+0.3+0.8: 3000 52.9*
x264 1080p60 6000 > nvenc upright30 0.55: 3000 23.5*
x264 1080p60 6000 > nvenc upright30 0.85: 3000 32.2*
x264 1080p60 6000 > x264 upright30 0.35+0.14+1: 3000 51.5*
x264 1080p60 6000 > x264 upright30 0.35+0.2+1: 3000 51.1*
x264 1080p60 6000 > x264 upright30 0.35+0.35+1: 3000 52.3*
x264 1080p60 6000 > x264 upright30 0.4+0.25+0.6: 3000 37.1*
x264 1080p60 6000 > x264 upright30 0.5+0.3+0.8: 3000 50.3*
x264 1080p60 6000 > x264 upright30 0.55: 3000 26.0*
x264 1080p60 6000 > x264 upright30 0.85: 3000 33.2*
x264 1080p60 9000 > nvenc upright30 0.3+0.16+0.75: 3000 50.0*
x264 1080p60 9000 > nvenc upright30 0.4+0.17+0.9: 3000 60.6*
x264 1080p60 9000 > x264 upright30 0.3+0.16+0.75: 3000 46.5*
x264 1080p60 9000 > x264 upright30 0.4+0.17+0.9: 3000 56.7*
`;

interface Measurement {
  id: string;
  score: number;
  checked: boolean;
  predicted: number;
}

function parsePicture(text: string): Picture {
  const [, lines, fps] = /^(upright|\d+p)(\d+)$/.exec(text)!;
  if (lines === "upright") return { width: 720, height: 1280, fps: +fps };
  const height = parseInt(lines);
  // 480p recordings were 852 wide.
  const width = height === 480 ? 852 : (height * 16) / 9;
  return { width, height, fps: +fps };
}

const KIND: Record<string, [VideoCodec, EncoderKind]> = {
  nvenc: ["h264", "nvenc"],
  x264: ["h264", "software"],
  hevc: ["hevc", "nvenc"],
  av1: ["av1", "nvenc"],
};

/** The zoom of a crop, or the height of the camera over the game and the zooms of both, as in 0.35+0.2+1. */
function reframeOf(framing: string): Reframe {
  const [first, camera, game] = framing.split("+").map(Number);
  const center = { x: 0.5, y: 0.5 };
  if (!camera) return { ...center, zoom: first };
  const top = { x: 1, y: 1, zoom: camera };
  return { ...center, zoom: game, layout: "split", splitRatio: first, top };
}

function predict(
  from: string[],
  sourceKbps: number,
  to?: string[],
  videoBitrateKbps = 0,
) {
  const [kind, x264Preset = null] = from[0].split("/");
  const [sourceCodec, encoder] = KIND[kind];
  const source = obs(sourceKbps, {
    sourceCodec,
    autoEncoder: encoder,
    obsEncoder: encoder,
    x264Preset,
    picture: parsePicture(from[1]),
  });
  const target = makeTarget("custom");
  if (!to) return arrive("passthrough", target, source).score!;
  const [again, picture, framing] = to;
  target.encoding.encoder = KIND[again][1];
  target.encoding.preset = {
    ...parsePicture(picture),
    videoBitrateKbps,
    audioBitrateKbps: 160,
    keyframeSec: 2,
  };
  if (framing) target.encoding.reframe = reframeOf(framing);
  return arrive("per-platform", target, source).score!;
}

const measurements: Measurement[] = MEASURED.trim()
  .split("\n")
  .flatMap((line) => {
    const [head, pairs] = line.split(": ");
    const [from, to] = head.split(" > ").map((side) => side.split(" "));
    return pairs.split(", ").map((pair) => {
      const [kbps, score] = pair.split(" ");
      return {
        id: `${head} ${kbps}`,
        score: parseFloat(score),
        checked: score.endsWith("*"),
        predicted: to
          ? predict(from, +from[2], to, +kbps)
          : predict(from, +kbps),
      };
    });
  });

const miss = (m: Measurement) => Math.abs(m.predicted - m.score);
const spread = (list: Measurement[]) =>
  Math.sqrt(list.reduce((sum, m) => sum + miss(m) ** 2, 0) / list.length);

describe("the score against the measurements", () => {
  it("misses by five points at most, also where it was never fitted", () => {
    expect(measurements).toHaveLength(277);
    for (const m of measurements)
      expect(miss(m), `${m.id}: ${m.score}, not ${m.predicted}`).toBeLessThan(
        5,
      );
    expect(spread(measurements.filter((m) => !m.checked))).toBeLessThan(1);
    expect(spread(measurements.filter((m) => m.checked))).toBeLessThan(2);
  });

  it("only gets a level wrong next to one of the cuts", () => {
    const level = (score: number) =>
      Number(score >= HOLDS) + Number(score >= SHARP);
    const wrong = measurements.filter(
      (m) => level(m.score) !== level(m.predicted),
    );
    expect(wrong.length).toBeLessThan(measurements.length / 10);
    for (const m of wrong)
      expect(
        Math.min(Math.abs(m.score - HOLDS), Math.abs(m.score - SHARP)),
        m.id,
      ).toBeLessThan(4);
  });
});

describe("one destination", () => {
  it("never looks better after a second pass than as a copy", () => {
    for (const platform of ["youtube", "custom", "x"] as const)
      for (const kbps of [1500, 3000, 6000, 12000, 25000, 50000])
        for (const [height, fps] of [
          [1080, 60],
          [1080, 30],
          [720, 60],
          [480, 30],
        ])
          for (const more of [{}, NO_CARD, { sourceCodec: "av1" as const }]) {
            const picture = { width: (height * 16) / 9, height, fps };
            const source = obs(kbps, { ...more, picture });
            const target = makeTarget(platform);
            target.encoding.preset = {
              ...picture,
              videoBitrateKbps: 51000,
              audioBitrateKbps: 160,
              keyframeSec: 2,
            };
            const copy = arrive("passthrough", target, source).score!;
            expect(arrive("per-platform", target, source).score!).toBeLessThan(
              copy,
            );
          }
  });

  it("has no score while nobody knows the bitrate or the size OBS sends", () => {
    const target = makeTarget("youtube");
    expect(arrive("passthrough", target, obs(null)).score).toBeNull();
    const blind = obs(9000, { picture: null });
    expect(arrive("passthrough", target, blind).score).toBeNull();
    // What was re-encoded still has a ceiling, and nothing OBS can send goes visibly past it.
    const again = arrive("per-platform", target, obs(null));
    expect(again).toMatchObject({ atBest: true, kbps: 9000 });
    const from = (kbps: number) =>
      arrive("per-platform", target, obs(kbps)).score!;
    expect(again.score).toBeGreaterThan(from(18000));
    expect(from(200000) - again.score!).toBeLessThan(2);
  });

  it("does not judge a picture larger than the ones measured", () => {
    const picture = { width: 2560, height: 1440, fps: 60 };
    const target = makeTarget("youtube");
    const source = obs(20000, { picture });
    expect(arrive("passthrough", target, source)).toMatchObject({
      score: null,
      trouble: null,
    });
    expect(arrive("per-platform", target, source).atBest).toBe(true);
  });

  it("has no score that depends on a card nobody could look at", () => {
    const blind = { autoEncoder: null, obsEncoder: null } as const;
    const target = makeTarget("youtube");
    expect(arrive("passthrough", target, obs(6000, blind)).score).toBeNull();
    expect(arrive("per-platform", target, obs(6000, blind))).toMatchObject({
      encoder: null,
      score: null,
    });
    expect(sharpFrom(obs(null, blind))).toBeNull();
    const hevc = obs(6000, { ...blind, sourceCodec: "hevc" });
    expect(arrive("passthrough", target, hevc).score).toBeGreaterThan(HOLDS);
    target.encoding.encoder = "nvenc";
    expect(arrive("per-platform", target, hevc).score).toBeGreaterThan(0);
  });

  it("goes by what was published of the cards nobody measured here", () => {
    const target = makeTarget("youtube");
    for (const sourceCodec of ["h264", "hevc", "av1"] as const) {
      const copy = (obsEncoder: EncoderKind) =>
        arrive("passthrough", target, obs(6000, { sourceCodec, obsEncoder }))
          .score!;
      expect(copy("nvenc") - copy("qsv")).toBeLessThan(VISIBLE);
      expect(copy("nvenc") - copy("amf")).toBeGreaterThan(VISIBLE);
      expect(copy("vaapi")).toBe(copy("amf"));
    }
    const again = (encoder: EncoderKind) =>
      arrive(
        "per-platform",
        { ...target, encoding: { ...target.encoding, encoder } },
        obs(25000),
      ).score!;
    expect(again("nvenc")).toBeGreaterThan(again("qsv"));
    expect(again("qsv")).toBeGreaterThan(again("software"));
    expect(again("software")).toBeGreaterThan(again("amf"));
  });

  it("tells what the card would add to a picture OBS leaves to the processor", () => {
    const gains = (from: QualitySource, mode: EncodingMode = "hybrid") => {
      const config = setup("youtube", "twitch");
      const source = readByEngine(config, from);
      return gainsOnCard(compare(config, source).plans[mode], source);
    };
    const x264 = (more: Partial<QualitySource> = {}, kbps = 6000) =>
      gains(obs(kbps, { obsEncoder: "software", ...more }));
    const { from, to, targets } = x264()!;
    // Measured at 6 Mbps: 48 on the preset OBS starts with, 56 on the card.
    expect([Math.round(from), Math.round(to)]).toEqual([48, 56]);
    expect(names(targets)).toEqual(["youtube", "twitch"]);
    expect(x264({ x264Preset: "medium" })).toBeNull();
    expect(x264({ autoEncoder: "amf" })).toBeNull();
    expect(x264({ autoEncoder: "software" })).toBeNull();
    expect(x264({ autoEncoder: null })).toBeNull();
    expect(x264({ sourceCodec: "hevc" })).toBeNull();
    expect(gains(obs(6000))).toBeNull();
    expect(gains(obs(null, { obsEncoder: "software" }))).toBeNull();
    // Over the limit of Twitch only the copy to YouTube shows it: 51 and 55 were measured after the second pass.
    expect(names(x264({}, 12000)!.targets)).toEqual(["youtube"]);
    const all = obs(12000, { obsEncoder: "software" });
    expect(gains(all, "per-platform")).toBeNull();
  });

  it("promises a sharp copy only where one that heavy is still a copy", () => {
    const config = setup("youtube", "twitch", "tiktok");
    const sharp = (mode: EncodingMode, more: Partial<QualitySource> = {}) => {
      const source = obs(6000, more);
      const { plans } = compare(config, source);
      return sharpCopies(plans[mode], source);
    };
    const found = sharp("hybrid")!;
    expect(found.kbps).toBe(9500);
    expect(names(found.targets)).toEqual(["youtube"]);
    expect(sharp("passthrough")).toEqual(found);
    expect(sharp("per-platform")).toBeNull();
    expect(sharp("hybrid", { obsEncoder: null })).toBeNull();
    config.targets[0].encoding.hybridOverride = "transcode";
    expect(sharp("hybrid")).toBeNull();
  });

  it("tells the bitrate from which a copy arrives sharp", () => {
    const small = { width: 1280, height: 720, fps: 60 };
    for (const source of [
      obs(null),
      obs(null, NO_CARD),
      obs(null, { ...NO_CARD, x264Preset: "medium" }),
      obs(null, { obsEncoder: "amf", sourceCodec: "hevc" }),
      obs(null, { picture: small }),
      obs(null, { sourceCodec: "hevc" }),
      obs(null, { sourceCodec: "av1", picture: small }),
    ]) {
      const kbps = sharpFrom(source)!;
      const at = (sourceKbps: number) =>
        arrive("passthrough", makeTarget("youtube"), { ...source, sourceKbps })
          .score;
      expect(at(kbps)).toBeGreaterThanOrEqual(SHARP);
      expect(at(kbps - 500)).toBeLessThan(SHARP);
    }
    // Measured at 1080p60: on NVENC 8 Mbps is short of the cut and 10 is past it; on x264, 12 is still short.
    expect(sharpFrom(obs(null))).toBe(9500);
    expect(sharpFrom(obs(null, NO_CARD))).toBe(13500);
  });

  it("has no such bitrate where the size is never sharp or was not measured", () => {
    const at = (picture: Picture | null) => sharpFrom(obs(null, { picture }));
    expect(at({ width: 854, height: 480, fps: 60 })).toBeNull();
    expect(at({ width: 2560, height: 1440, fps: 60 })).toBeNull();
    expect(at(null)).toBeNull();
  });

  it("may be refused over the limits of the platform, whatever its quality is", () => {
    const [twitch, youtube, x] = ["twitch", "youtube", "x"].map((p) =>
      makeTarget(p as PlatformId),
    );
    const heavy = obs(12000);
    expect(arrive("passthrough", twitch, heavy).trouble).toEqual({
      kind: "kbps",
      max: 6000,
    });
    expect(arrive("passthrough", youtube, heavy).trouble).toBeNull();
    // Nobody publishes the limits of this one, so nothing is said about them.
    expect(arrive("passthrough", x, heavy).trouble).toBeNull();
    const hevc = obs(6000, { sourceCodec: "hevc" });
    expect(arrive("passthrough", twitch, hevc).trouble?.kind).toBe("codec");
    const large = obs(6000, {
      picture: { width: 2560, height: 1440, fps: 60 },
    });
    expect(arrive("passthrough", twitch, large).trouble?.kind).toBe("height");
    const fast = obs(6000, { picture: { ...FULL_HD, fps: 120 } });
    expect(arrive("passthrough", twitch, fast).trouble?.kind).toBe("fps");
    const ntsc = obs(6000, { picture: { ...FULL_HD, fps: 59.94 } });
    expect(arrive("passthrough", twitch, ntsc).trouble).toBeNull();
  });

  it("arrives sideways when a wide picture is copied to an upright platform", () => {
    const tiktok = makeTarget("tiktok");
    const { trouble } = arrive("passthrough", tiktok, obs(6000));
    expect(trouble).toEqual({ kind: "sideways", sure: true });
    // Another program may already send it upright.
    const blind = obs(null, { picture: null });
    expect(arrive("passthrough", tiktok, blind).trouble).toEqual({
      kind: "sideways",
      sure: false,
    });
    expect(arrive("hybrid", tiktok, obs(6000))).toMatchObject({
      action: "transcode",
      upright: true,
      trouble: null,
    });
    const standing = obs(6000, {
      picture: { width: 1080, height: 1920, fps: 60 },
    });
    expect(arrive("passthrough", tiktok, standing)).toMatchObject({
      upright: true,
      trouble: null,
      score: null,
    });
    tiktok.encoding.sourceFeed = "vertical";
    expect(arrive("passthrough", tiktok, obs(6000))).toMatchObject({
      upright: true,
      trouble: null,
      out: null,
    });
  });

  it("arrives stretched when another shape is fitted to the size of the platform", () => {
    const standing = obs(6000, {
      picture: { width: 1080, height: 1920, fps: 60 },
    });
    const twitch = makeTarget("twitch");
    expect(arrive("per-platform", twitch, standing).trouble?.kind).toBe(
      "stretched",
    );
    expect(arrive("passthrough", twitch, standing).trouble).toBeNull();
    const tiktok = makeTarget("tiktok");
    expect(arrive("per-platform", tiktok, standing).trouble).toBeNull();
  });

  it("arrives worse the tighter the upright crop is", () => {
    const framed = (reframe?: Reframe, sourceFeed?: InputFeed) => {
      const tiktok = makeTarget("tiktok");
      Object.assign(tiktok.encoding, { reframe, sourceFeed });
      return arrive("per-platform", tiktok, obs(6000));
    };
    const at = (zoom: number, more: Partial<Reframe> = {}) =>
      framed({ x: 0.5, y: 0.5, zoom, ...more });
    const plain = framed();
    expect(at(1).score).toBe(plain.score);
    expect(at(0.7).score).toBeLessThan(plain.score! - VISIBLE);
    expect(at(0.45).score).toBeLessThan(at(0.7).score! - VISIBLE);
    // A camera over the game leaves room for more of the canvas, which is then made smaller.
    const split = at(1, { layout: "split" });
    const tight = at(0.6, { layout: "split" });
    expect(split.score).toBeGreaterThan(plain.score! + VISIBLE);
    expect(tight.score).toBeLessThan(split.score! - VISIBLE);
    for (const arrival of [at(0.7), tight])
      expect(cropCosts(arrival, obs(6000))).toEqual({
        what: "zoom",
        scene: null,
      });
    for (const arrival of [plain, at(0.95), split])
      expect(cropCosts(arrival, obs(6000))).toBeNull();
    // The separate vertical feed skips the crop.
    const own = framed({ x: 0.5, y: 0.5, zoom: 0.45 }, "vertical");
    expect(own.score).toBe(framed(undefined, "vertical").score);
    expect(cropCosts(own, obs(6000))).toBeNull();
  });

  it("goes by the camera when it is what blurs first", () => {
    const over = (zoom: number, more: Partial<Reframe> = {}) => {
      const tiktok = makeTarget("tiktok");
      tiktok.encoding.reframe = { ...reframeOf(`0.35+${zoom}+1`), ...more };
      return arrive("per-platform", tiktok, obs(6000));
    };
    // A face moves little: made as large as the game, it holds better.
    expect(over(0.35).score).toBe(over(0.5).score);
    expect(over(0.14).score).toBeLessThan(over(0.35).score! - VISIBLE);
    expect(cropCosts(over(0.14), obs(6000))).toEqual({
      what: "camera",
      scene: null,
    });
    expect(cropCosts(over(0.35), obs(6000))).toBeNull();
    // Kept from an earlier crop, but not shown.
    expect(cropCosts(over(0.14, { layout: "single" }), obs(6000))).toBeNull();
  });

  it("goes by the scene that blurs first, and names it", () => {
    const source = obs(12000);
    const tiktok = makeTarget("tiktok");
    const plain = arrive("per-platform", tiktok, source).score!;
    const center = { x: 0.5, y: 0.5 };
    tiktok.encoding.sceneReframes = [
      { scene: "Chat", ...center, zoom: 1 },
      { scene: "Game", ...center, zoom: 0.55 },
    ];
    const framed = arrive("per-platform", tiktok, source);
    // Measured: 57.8 with the plain cut, 40.6 with this one.
    expect([Math.round(plain), Math.round(framed.score!)]).toEqual([59, 41]);
    expect(cropCosts(framed, source)).toEqual({ what: "zoom", scene: "Game" });
    // The separate vertical feed skips every crop.
    tiktok.encoding.sourceFeed = "vertical";
    const own = arrive("per-platform", tiktok, source);
    expect(own.score).toBeGreaterThanOrEqual(plain);
    expect(cropCosts(own, source)).toBeNull();
  });

  it("keeps the sound of OBS in a copy, and counts it", () => {
    const [youtube, tiktok] = [makeTarget("youtube"), makeTarget("tiktok")];
    const source = obs(6000, { sourceAudioKbps: 320 });
    expect(arrive("hybrid", youtube, source).audioKbps).toBe(320);
    expect(arrive("hybrid", tiktok, source).audioKbps).toBe(128);
    tiktok.encoding.sourceFeed = "vertical";
    expect(arrive("hybrid", tiktok, source).audioKbps).toBe(128);
    expect(arrive("hybrid", youtube, obs(6000)).audioKbps).toBe(192);
  });
});

describe("what this PC tells", () => {
  const stream = {
    ...FULL_HD,
    videoCodec: "hevc",
    kbps: 8000,
    encoder: null,
    x264Preset: null,
    audioKbps: 320,
    smartTranscodes: ["a"],
  } as const;
  const nvenc = { kind: "nvenc", label: "NVENC", available: true } as const;
  const software = {
    kind: "software",
    label: "x264",
    available: true,
  } as const;
  const sent = (more: Partial<ObsStream> = {}): ObsStream => ({
    ...stream,
    smartTranscodes: [...stream.smartTranscodes],
    ...more,
  });
  const read = (more: Partial<Parameters<typeof sourceOf>[0]> = {}) =>
    sourceOf({
      fromObs: true,
      stream: sent(),
      liveCodec: undefined,
      encoders: [nvenc, software],
      evensVolume: false,
      cpuThreads: 12,
      ...more,
    });

  it("is what OBS is set to send", () => {
    expect(read()).toMatchObject({
      sourceKbps: 8000,
      sourceAudioKbps: 320,
      sourceCodec: "hevc",
      picture: FULL_HD,
      autoEncoder: "nvenc",
    });
  });

  it("takes the codec from the same reading as the rest", () => {
    // The check of OBS may still hold the codec from before it was changed there.
    const changed = sent({ videoCodec: "h264", smartTranscodes: [] });
    const source = read({ stream: changed, liveCodec: "hevc" });
    expect(source.sourceCodec).toBe("h264");
    expect(arrive("hybrid", makeTarget("twitch"), source).action).toBe("copy");
    expect(read({ stream: null, liveCodec: "hevc" }).sourceCodec).toBe("hevc");
  });

  it("counts the sound Corneta makes when it evens the volume out", () => {
    expect(read({ evensVolume: true }).sourceAudioKbps).toBeNull();
    expect(read({ stream: null }).sourceAudioKbps).toBeNull();
  });

  it("says nothing of what another program sends", () => {
    expect(read({ fromObs: false, liveCodec: "hevc" })).toMatchObject({
      sourceKbps: null,
      sourceCodec: "h264",
      picture: null,
      smartTranscodes: [],
    });
  });

  it("goes by the encoder OBS says it uses, whatever the card is", () => {
    const encoder = "software" as const;
    const x264 = read({ stream: sent({ encoder, x264Preset: "medium" }) });
    expect(x264).toMatchObject({
      autoEncoder: "nvenc",
      obsEncoder: "software",
      x264Preset: "medium",
    });
    const early = read({ stream: sent({ encoder: "amf" }), encoders: [] });
    expect(early).toMatchObject({ autoEncoder: null, obsEncoder: "amf" });
  });

  it("presumes what OBS picks when it was left alone", () => {
    const amd = { kind: "amf", label: "AMD", available: true } as const;
    expect(read().obsEncoder).toBe("nvenc");
    expect(read({ encoders: [amd, software] })).toMatchObject({
      autoEncoder: "amf",
      obsEncoder: "software",
    });
    expect(read({ encoders: [] }).obsEncoder).toBeNull();
  });

  it("re-encodes on the processor without a card that works", () => {
    const encoders = [{ ...nvenc, available: false }, software];
    expect(read({ encoders })).toMatchObject({
      anyHwAvailable: false,
      autoEncoder: "software",
    });
    expect(read({ encoders: [] })).toMatchObject({
      anyHwAvailable: true,
      autoEncoder: null,
    });
  });
});

describe("the most OBS can send without anything being re-encoded", () => {
  const ceiling = (
    config: AppConfig,
    mode: EncodingMode = "hybrid",
    source = obs(12000),
  ) => copyCeiling(compare(config, source).plans[mode], source);

  it("is the lowest limit of the destinations that get a copy", () => {
    const config = setup("youtube", "kick", "twitch", "tiktok");
    for (const mode of ["passthrough", "hybrid"] as const)
      expect(ceiling(config, mode)).toEqual({
        kbps: 6000,
        target: config.targets[2],
      });
    config.targets[2].encoding.hybridOverride = "transcode";
    expect(ceiling(config)?.kbps).toBe(8000);
    config.targets[2].enabled = false;
    expect(ceiling(config)?.kbps).toBe(8000);
    expect(ceiling(setup("tiktok", "custom"))).toBeNull();
  });

  it("does not exist where everything is re-encoded, or for a codec nobody takes", () => {
    expect(ceiling(setup("twitch"), "per-platform")).toBeNull();
    const hevc = obs(6000, { sourceCodec: "hevc" });
    expect(ceiling(setup("twitch"), "hybrid", hevc)).toBeNull();
  });
});

describe("the three modes side by side", () => {
  const usual = setup("twitch", "youtube", "kick", "tiktok");

  it("recommends Smart while only the upright picture has to be re-encoded", () => {
    const found = compare(usual, obs(6000));
    expect(found.best).toBe("hybrid");
    expect(found.why).toMatchObject({ kind: "only", because: "shape" });
    expect(found.notes).toEqual({
      passthrough: { kind: "sideways", count: 1 },
      hybrid: { kind: "best" },
      "per-platform": { kind: "heavierWorse" },
    });
    expect(levels(found, "twitch")).toEqual([2, 2, 1]);
    expect(behind(rowOf(found, "twitch").cells["per-platform"])).toBe("little");
    // At 9 Mbps nobody tells the second pass from the copy, and it still is not better.
    expect(rowOf(found, "youtube").same).toBe(true);
    expect(found.rows.map((row) => names(row.targets))).toEqual([
      ["twitch", "kick"],
      ["youtube"],
      ["tiktok"],
    ]);
  });

  it("says that two modes give the same when they do", () => {
    const wide = compare(setup("twitch", "youtube"), obs(6000));
    expect(wide.why).toEqual({ kind: "asIs" });
    expect(wide.notes.hybrid).toEqual({ kind: "same", as: "passthrough" });
    expect(wide.notes.passthrough).toEqual({ kind: "same", as: "hybrid" });
    const upright = compare(setup("tiktok", "instagram"), obs(6000));
    expect(upright.notes["per-platform"]).toEqual({
      kind: "same",
      as: "hybrid",
    });
  });

  it("re-encodes in Smart what passes a limit, and keeps the better copy for the others", () => {
    const config = setup("twitch", "youtube");
    const found = compare(config, readByEngine(config, obs(12000)));
    expect(found.best).toBe("hybrid");
    expect(found.why).toMatchObject({ kind: "only", because: "limits" });
    expect(found.notes.passthrough).toEqual({ kind: "refused", count: 1 });
    expect(levels(found, "youtube")).toEqual([3, 3, 2]);
    expect(found.redo).toEqual([]);
  });

  it("gives no reason that is false for one of the pictures it re-encodes", () => {
    const why = (config: AppConfig) =>
      compare(config, readByEngine(config, obs(12000))).why;
    expect(why(setup("twitch", "tiktok"))).toMatchObject({ because: null });
    // YouTube takes the copy: it is re-encoded because someone chose so.
    const chosen = setup("twitch", "youtube");
    chosen.targets[1].encoding.hybridOverride = "transcode";
    expect(why(chosen)).toMatchObject({ because: null });
  });

  it("asks to re-encode what OBS hides from Smart", () => {
    // The advanced output mode of OBS: this screen reads its bitrate, and the engine does not.
    const config = setup("twitch", "youtube");
    const source = obs(12000);
    const found = compare(config, source);
    expect(found.notes.hybrid).toEqual({ kind: "refused", count: 1 });
    expect(found.best).toBe("hybrid");
    expect(names(found.redo)).toEqual(["twitch"]);
    const [alert, ...others] = alertsOf("hybrid", found);
    expect(others).toEqual([]);
    expect(alert.problems.map((one) => one.kind)).toEqual(["kbps"]);
    const settled = apply(config, alert.fix!, source);
    expect(settled.targets.map((t) => t.encoding.hybridOverride)).toEqual([
      "transcode",
      undefined,
    ]);
    expect(alertsOf("hybrid", compare(settled, source))).toEqual([]);
    expect(compare(settled, source).notes.hybrid).toEqual({ kind: "best" });
  });

  it("recommends the second pass for all only when the copies do not fit the upload", () => {
    const config = setup("youtube", "custom");
    const heavy = obs(25000);
    expect(compare(config, heavy).best).not.toBe("per-platform");
    const tight = { uploadMbps: 34, maxSessions: 8 };
    const found = compare(config, heavy, tight);
    expect(found.best).toBe("per-platform");
    expect(found.why).toEqual({ kind: "internet" });
    expect(found.notes.hybrid).toEqual({ kind: "internet" });
    expect(alertsOf("hybrid", found)).toMatchObject([
      { problems: [{ kind: "internet" }], fix: { mode: "per-platform" } },
    ]);
    const hopeless = { uploadMbps: 5, maxSessions: 8 };
    expect(
      alertsOf("hybrid", compare(config, heavy, hopeless))[0].fix,
    ).toBeNull();
  });

  it("does not blame the upload for copies that fit it", () => {
    // TikTok was told to take the copy, which arrives sideways, and re-encoding it leaves no room for X.
    const config = setup("tiktok", "x");
    const [tiktok] = config.targets;
    tiktok.encoding.hybridOverride = "copy";
    tiktok.encoding.preset = {
      ...PLATFORMS.tiktok.recommended,
      videoBitrateKbps: 9000,
    };
    const limits = { uploadMbps: 15, maxSessions: 8 };
    const found = compare(config, obs(6000), limits);
    expect(MODES.map((mode) => found.plans[mode].fit)).not.toContain("bad");
    expect(found.smart.fit).toBe("bad");
    expect(found.best).toBe("per-platform");
    expect(found.why).toEqual({ kind: "fits" });
  });

  it("counts the sound a copy keeps", () => {
    const limits = { uploadMbps: 12.5, maxSessions: 8 };
    const { plans } = compare(
      setup("twitch", "youtube"),
      obs(6000, { sourceAudioKbps: 320 }),
      limits,
    );
    expect(plans.hybrid.cost.uploadKbps).toBe(12640);
    expect(plans.hybrid.fit).toBe("bad");
  });

  it("does not claim a loss it cannot size while the bitrate of OBS is unknown", () => {
    const found = compare(usual, obs(null));
    expect(found.best).toBe("hybrid");
    expect(found.notes["per-platform"]).toEqual({ kind: "heavier" });
    expect(levels(found, "twitch")).toEqual([null, null, 2]);
    expect(found.plans.hybrid.assumedKbps).toBe(6000);
    expect(compare(usual, obs(6000)).plans.hybrid.assumedKbps).toBeNull();
  });

  it("counts fewer frames as worse even when each one is as clean", () => {
    const found = compare(setup("facebook"), obs(2000));
    const cell = rowOf(found, "facebook").cells["per-platform"];
    expect(cell.shrunk).toEqual({ height: 720, fps: 30 });
    expect(behind(cell)).toBe("little");
    expect(found.notes["per-platform"]).toEqual({ kind: "heavierWorse" });
  });

  it("only calls a mode heavier or worse when it is", () => {
    const note = (config: AppConfig, kbps: number) =>
      compare(config, readByEngine(config, obs(kbps))).notes["per-platform"];
    // Twitch is over its limit, and the encode Smart makes for it serves both.
    const shared = setup("twitch", "kick");
    const { plans } = compare(shared, readByEngine(shared, obs(8000)));
    expect(plans["per-platform"].weight).toEqual(plans.hybrid.weight);
    expect(note(shared, 8000)).toEqual({ kind: "worse" });
    expect(note(setup("youtube"), 6000)).toEqual({ kind: "heavier" });
    expect(note(setup("youtube"), 3000)).toEqual({ kind: "heavier" });
    expect(note(setup("twitch"), 6000)).toEqual({ kind: "heavierWorse" });
  });

  it("never drops a level when OBS sends a better picture", () => {
    for (const platform of ["youtube", "custom", "twitch", "tiktok"] as const)
      for (const videoBitrateKbps of [3000, 6000, 9000, 12600]) {
        const config = setup(platform);
        const { encoding } = config.targets[0];
        encoding.preset = {
          ...PLATFORMS[platform].recommended,
          videoBitrateKbps,
        };
        let before = levels(compare(config, obs(1500)), platform);
        for (let kbps = 2000; kbps <= 25000; kbps += 250) {
          const now = levels(compare(config, obs(kbps)), platform);
          now.forEach((level, at) =>
            expect(level, `${platform} ${kbps} ${MODES[at]}`).toSatisfy(
              (one: number | null) => one === null || one >= (before[at] ?? 0),
            ),
          );
          before = now;
        }
      }
  });

  it("judges an H.264 picture by the encoder OBS picks on this PC", () => {
    const config = setup("twitch");
    expect(levels(compare(config, obs(6000)), "twitch")[0]).toBe(2);
    expect(levels(compare(config, obs(6000, NO_CARD)), "twitch")[0]).toBe(1);
    const levelAt = (kbps: number) =>
      levels(compare(setup("youtube"), obs(kbps)), "youtube")[0];
    expect([3000, 6000, 12000, 25000].map(levelAt)).toEqual([1, 2, 3, 3]);
  });

  it("tells when a second pass someone asked for is no longer worth it", () => {
    const config = setup("twitch");
    config.targets[0].encoding.hybridOverride = "transcode";
    const better = (kbps: number) => {
      const { plans } = compare(config, obs(kbps));
      return betterAsCopy(
        plans.hybrid.arrivals[0],
        plans.passthrough.arrivals[0],
      );
    };
    // Over the limit it is what makes the platform take the picture.
    expect(better(12000)).toBe(false);
    expect(better(6000)).toBe(true);
  });

  it("keeps apart two channels of a platform that arrive in different ways", () => {
    const config = setup("youtube", "youtube", "twitch");
    config.targets[1].encoding.hybridOverride = "transcode";
    const found = compare(config, obs(12000));
    expect(
      found.rows.filter((r) => names(r.targets)[0] === "youtube"),
    ).toHaveLength(2);
  });

  it("splits the upload by destination exactly as it is counted", () => {
    const config = setup("twitch", "youtube", "tiktok", "instagram", "x");
    config.targets[3].encoding.sourceFeed = "vertical";
    for (const source of [obs(null), obs(8000, { sourceAudioKbps: 320 })])
      for (const mode of MODES) {
        const plan = compare(config, source).plans[mode];
        const sum = plan.arrivals.reduce(
          (all, a) => all + wireKbps(plan, a),
          0,
        );
        expect(sum).toBe(plan.cost.uploadKbps);
      }
  });

  it("does not break without a destination", () => {
    const empty = compare(setup(), obs(6000));
    expect(empty.rows).toEqual([]);
    expect(empty.best).toBe("hybrid");
    expect(alertsOf("hybrid", empty)).toEqual([]);
  });
});

describe("what goes wrong and the button that settles it", () => {
  const settle = (
    config: AppConfig,
    mode: EncodingMode,
    source = obs(6000),
  ) => {
    const used = { ...config, mode };
    const [alert] = alertsOf(mode, compare(used, source));
    return { alert, after: apply(used, alert.fix!, source) };
  };

  it("moves to Smart when a copy arrives sideways", () => {
    const { alert, after } = settle(setup("twitch", "tiktok"), "passthrough");
    expect(alert).toMatchObject({
      problems: [{ kind: "sideways" }],
      fix: { mode: "hybrid" },
    });
    expect(alertsOf(after.mode, compare(after, obs(6000)))).toEqual([]);
  });

  it("moves to Smart and re-encodes what it would miss, in one go", () => {
    const { after } = settle(setup("twitch"), "passthrough", obs(12000));
    expect(after.mode).toBe("hybrid");
    expect(alertsOf(after.mode, compare(after, obs(12000)))).toEqual([]);
  });

  it("puts under one button everything it settles", () => {
    const { alert, after } = settle(
      setup("twitch", "kick", "tiktok"),
      "passthrough",
      obs(12000),
    );
    expect(alert.fix?.mode).toBe("hybrid");
    expect(
      alert.problems.map((one) => [
        one.kind,
        names(one.arrivals.map((a) => a.target)),
      ]),
    ).toEqual([
      ["kbps", ["twitch", "kick"]],
      ["sideways", ["tiktok"]],
    ]);
    expect(alertsOf(after.mode, compare(after, obs(12000)))).toEqual([]);
  });

  it("counts on what re-encoding a copy over the limit saves of the upload", () => {
    const config = setup("twitch", "youtube", "kick");
    const limits = { uploadMbps: 35, maxSessions: 8 };
    const [alert, ...others] = alertsOf(
      "hybrid",
      compare(config, obs(12000), limits),
    );
    expect(others).toEqual([]);
    expect(alert.problems.map((one) => one.kind)).toEqual(["kbps", "internet"]);
    const after = apply(config, alert.fix!, obs(12000));
    expect(alertsOf("hybrid", compare(after, obs(12000), limits))).toEqual([]);
    // Where it does not save enough, the button does not promise to.
    const [, short] = alertsOf(
      "hybrid",
      compare(config, obs(12000), { ...limits, uploadMbps: 10 }),
    );
    expect(short).toMatchObject({
      problems: [{ kind: "internet" }],
      fix: null,
    });
  });

  it("drops a choice made by hand when Smart gets it right on its own", () => {
    const config = setup("twitch", "tiktok");
    config.targets[1].encoding.hybridOverride = "copy";
    const { alert, after } = settle(config, "hybrid");
    expect(alert.problems.map((one) => one.kind)).toEqual(["sideways"]);
    expect(after.targets[1].encoding.hybridOverride).toBeUndefined();
    expect(alertsOf("hybrid", compare(after, obs(6000)))).toEqual([]);
  });

  it("brings a bitrate set too high down to the limit", () => {
    const config = setup("twitch");
    const { encoding } = config.targets[0];
    encoding.preset = {
      width: 1920,
      height: 1080,
      fps: 60,
      videoBitrateKbps: 8400,
      audioBitrateKbps: 160,
      keyframeSec: 2,
    };
    const { alert, after } = settle(config, "per-platform");
    expect(alert).toMatchObject({
      problems: [{ kind: "kbps" }],
      fix: { lower: [{}] },
    });
    expect(after.targets[0].encoding.preset?.videoBitrateKbps).toBe(6000);
  });

  it("offers the best quality that fits the upload before asking to take a platform off", () => {
    const problem = (config: AppConfig, uploadMbps: number) => {
      const limits = { uploadMbps, maxSessions: 8 };
      const [alert] = alertsOf(config.mode, compare(config, obs(6000), limits));
      const after = alert.fix && apply(config, alert.fix, obs(6000));
      return {
        alert,
        fit: after && compare(after, obs(6000), limits).plans[config.mode].fit,
      };
    };
    const tiktok = problem(setup("tiktok"), 2.5);
    expect(tiktok.alert).toMatchObject({
      problems: [{ kind: "internet" }],
      fix: { save: { to: "eco" } },
    });
    expect(tiktok.fit).toBe("ok");
    expect(problem(setup("tiktok"), 1.5).alert.fix).toBeNull();
    const heavy = setup("tiktok");
    heavy.targets[0].encoding.preset = {
      ...PLATFORMS.tiktok.recommended,
      videoBitrateKbps: 9000,
    };
    expect(problem(heavy, 4)).toMatchObject({
      alert: { fix: { save: { to: "standard" } } },
      fit: "ok",
    });
  });

  it("goes back to a copy when the second pass stretches the picture", () => {
    const picture = { width: 2560, height: 1080, fps: 60 };
    const { alert } = settle(
      setup("twitch"),
      "per-platform",
      obs(6000, { picture }),
    );
    expect(alert).toMatchObject({
      problems: [{ kind: "stretched" }],
      fix: { mode: "hybrid" },
    });
    // Over the limit as well, no mode saves it: only OBS can change its size.
    const heavy = readByEngine(setup(), obs(12000, { picture }));
    const [stuck] = alertsOf("per-platform", compare(setup("twitch"), heavy));
    expect(stuck.fix).toBeNull();
  });

  it("warns about more encodes at once than the card takes", () => {
    const config = setup("twitch", "youtube", "facebook");
    const found = compare(config, obs(6000), {
      uploadMbps: null,
      maxSessions: 2,
    });
    expect(found.notes["per-platform"]).toEqual({ kind: "overload" });
    expect(alertsOf("per-platform", found)).toMatchObject([
      { problems: [{ kind: "sessions" }], fix: { mode: "hybrid" } },
    ]);
  });

  it("warns about more than this PC can take next to a game", () => {
    const small = { ...NO_CARD, cpuThreads: 8 };
    const config = setup("twitch", "youtube", "tiktok");
    expect(
      alertsOf("per-platform", compare(config, obs(6000, small))),
    ).toMatchObject([
      { problems: [{ kind: "heavy" }], fix: { mode: "hybrid" } },
    ]);
    // Smart re-encodes Twitch as well because of the bitrate: only OBS makes that lighter.
    const heavy = readByEngine(config, obs(12000, small));
    const [alert, ...others] = alertsOf("hybrid", compare(config, heavy));
    expect(others).toEqual([]);
    expect(alert.fix).toBeNull();
    expect(alert.problems[0].kind).toBe("heavy");
    expect(names(alert.problems[0].arrivals.map((a) => a.target))).toEqual([
      "twitch",
      "tiktok",
    ]);
    expect(alertsOf("hybrid", compare(config, obs(6000, small)))).toEqual([]);
  });
});

describe("the weight on this PC", () => {
  const weights = (config: AppConfig, source: QualitySource) =>
    MODES.map((mode) => compare(config, source).plans[mode].weight);

  it("is nothing for copies and little for one upright picture on the card", () => {
    const [copies, smart, all] = weights(
      setup("twitch", "youtube", "kick", "tiktok"),
      obs(6000),
    );
    expect(copies).toEqual({ load: 0, on: null });
    expect(smart.on).toBe("card");
    expect(smart.load).toBeLessThan(0.1);
    expect(all.load).toBeGreaterThan(5 * smart.load);
    expect(all.load).toBeLessThan(1);
  });

  it("shares one encode between destinations that get the same picture", () => {
    const one = weights(setup("twitch"), obs(6000))[2];
    const two = weights(setup("twitch", "kick"), obs(6000))[2];
    expect(two).toEqual(one);
  });

  it("shares it as well when one of them asks by name for what the other gets on its own", () => {
    for (const [source, encoder] of [
      [obs(6000, NO_CARD), "software"],
      [obs(6000), "nvenc"],
    ] as const) {
      const config = setup("twitch", "kick");
      const { weight, cost } = compare(config, source).plans["per-platform"];
      config.targets[1].encoding.encoder = encoder;
      const named = compare(config, source).plans["per-platform"];
      expect(named.weight).toEqual(weight);
      expect(named.cost.hwTranscodeCount).toBe(cost.hwTranscodeCount);
    }
  });

  it("has a word for each stretch of it", () => {
    const heft = (load: number) => heftOf({ load, on: "card" });
    expect([0, 0.05, 0.2, 0.7, 1].map(heft)).toEqual([
      "none",
      "hardly",
      "some",
      "heavy",
      "over",
    ]);
  });

  it("is unknown for what is re-encoded while nobody could look at the card", () => {
    const found = compare(
      setup("twitch", "youtube", "kick", "facebook"),
      obs(6000, { autoEncoder: null, obsEncoder: null, cpuThreads: 4 }),
    );
    const heft = (mode: EncodingMode) => heftOf(found.plans[mode].weight);
    expect(MODES.map(heft)).toEqual(["none", "none", "unknown"]);
    // Nothing is said to be too heavy without knowing on what it runs.
    expect(found.notes["per-platform"].kind).not.toBe("overload");
  });

  it("falls on the processor without a card, and depends on how many threads it has", () => {
    const config = setup("twitch", "youtube", "tiktok");
    const at = (cpuThreads: number) =>
      weights(config, obs(6000, { ...NO_CARD, cpuThreads }))[2];
    expect(at(6).on).toBe("processor");
    expect(at(6).load).toBeGreaterThan(1);
    expect(at(32).load).toBeLessThan(1);
    expect(compare(config, obs(6000, NO_CARD)).notes["per-platform"].kind).toBe(
      "overload",
    );
  });
});

describe("the bitrates offered for what is re-encoded", () => {
  it("never go over what the platform takes", () => {
    for (const { id, copyLimits } of Object.values(PLATFORMS))
      for (const { kbps } of stopsOf(id))
        expect(kbps, id).toBeLessThanOrEqual(copyLimits?.maxKbps ?? Infinity);
    const offered = (id: PlatformId) => stopsOf(id).map((stop) => stop.kbps);
    // The usual bitrate already is the limit of the first one, and nearly that of the second.
    expect(offered("twitch")).toEqual([3600, 6000]);
    expect(offered("kick")).toEqual([3600, 6000, 8000]);
    expect(offered("youtube")).toEqual([5400, 9000, 12600]);
  });
});

describe("what to set in OBS", () => {
  const advise = (
    config: AppConfig,
    source = obs(null),
    uploadMbps: number | null = null,
  ) => adviceFor(config, source, uploadMbps);
  const inMode = (mode: EncodingMode, ...platforms: PlatformId[]) => ({
    ...setup(...platforms),
    mode,
  });

  it("goes no higher than the least a platform takes as a copy", () => {
    const config = setup("youtube", "twitch", "kick", "tiktok");
    const twitch = { kind: "limit", target: config.targets[1] };
    const advice = advise(config);
    expect(advice).toEqual({
      picture: FULL_HD,
      kbps: 6000,
      because: twitch,
    });
    // It is where everything is copied again, not what Smart makes of the bitrate of today.
    const today = readByEngine(config, obs(12000));
    expect(advise(config, today)).toEqual(advice);
    // The upright one arrives sideways anyway: it does not hold the others back.
    expect(advise({ ...config, mode: "passthrough" })).toEqual(advice);
  });

  it("goes as high as it takes to arrive sharp where the limit is far above", () => {
    const config = setup("youtube");
    for (const source of [obs(null), obs(null, NO_CARD)]) {
      const { kbps, because } = advise(config, source);
      expect(because).toEqual({ kind: "sharp" });
      expect(kbps).toBe(sharpFrom(source));
    }
  });

  it("goes by the encoder it tells to use, not by the one OBS is on", () => {
    const slow = { obsEncoder: "software", x264Preset: "medium" } as const;
    const { kbps } = advise(setup("youtube"), obs(null, slow));
    // The preset OBS is on is sharp from 9 Mbps; the card the guide asks for, only from 9.5.
    expect(sharpFrom(obs(null, slow))).toBe(9000);
    expect(kbps).toBe(9500);
  });

  it("keeps to the usual bitrate where nobody published a limit", () => {
    const config = setup("youtube", "x");
    expect(advise(config)).toMatchObject({
      kbps: 3000,
      because: { kind: "usual", target: config.targets[1] },
    });
  });

  it("fits the upload when it was measured", () => {
    const config = setup("twitch", "youtube", "kick");
    const { kbps, because } = advise(config, obs(null), 15);
    expect(because).toEqual({ kind: "internet" });
    expect(kbps % 500).toBe(0);
    const { fit } = compare(config, obs(kbps), {
      uploadMbps: 15,
      maxSessions: null,
    }).plans.hybrid;
    expect(fit).toBe("ok");
    expect(advise(config, obs(null), 100).because.kind).toBe("limit");
    // No bitrate solves an upload this small.
    expect(advise(config, obs(null), 2).because.kind).toBe("limit");
  });

  it("asks for a rich signal when everything is re-encoded", () => {
    expect(advise(inMode("per-platform", "twitch", "tiktok"))).toEqual({
      picture: FULL_HD,
      kbps: 12000,
      because: { kind: "signal" },
    });
    expect(advise(inMode("per-platform", "facebook"))).toMatchObject({
      picture: { width: 1280, height: 720, fps: 30 },
      kbps: 6500,
    });
  });

  it("asks for an upright picture when nothing else goes out", () => {
    expect(advise(inMode("passthrough", "tiktok"))).toMatchObject({
      picture: { width: 720, height: 1280 },
      kbps: 3000,
      because: { kind: "usual" },
    });
    expect(advise(setup("tiktok"))).toMatchObject({
      picture: { width: 1920, height: 1080 },
      because: { kind: "signal" },
    });
  });
});
