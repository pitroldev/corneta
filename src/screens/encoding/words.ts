import type { I18n, MessageKey } from "../../lib/i18n";
import { platformName } from "../../lib/platforms";
import type { Arrival, Picture, Stop, Trouble } from "../../lib/quality";
import type { EncoderKind, Target, VideoCodec } from "../../lib/types";

export const CODECS: Record<VideoCodec, string> = {
  h264: "H.264",
  hevc: "HEVC",
  av1: "AV1",
};

/** Whose card it is, for whoever knows the name better than the technology. */
export const CARDS: Partial<Record<EncoderKind, string>> = {
  nvenc: "NVIDIA",
  qsv: "Intel",
  amf: "AMD",
  vaapi: "AMD/Intel",
  videotoolbox: "Apple",
};

export const STOPS: Record<Stop["id"], MessageKey> = {
  eco: "encoding.target.stop.eco",
  standard: "encoding.target.stop.standard",
  sharp: "encoding.target.stop.sharp",
};

type Fmt = I18n["fmt"];

const fpsText = (fps: number, fmt: Fmt) =>
  `${fmt.num(Math.round(fps * 100) / 100)} fps`;

/** The exact size, for whoever opened the numbers: "1920×1080, 60 fps". */
export const frameText = ({ width, height, fps }: Picture, fmt: Fmt): string =>
  `${width}×${height}, ${fpsText(fps, fmt)}`;

/** An upright 720×1280 goes by its width, as on every other screen. */
const heightText = ({ width, height }: Picture) =>
  `${Math.min(width, height)}p`;

/** What a video is, in the numbers streamers know: "1080p, 60 fps, 6.0 Mbps". */
export const signalText = (
  sent: Picture & { kbps: number | null },
  fmt: Fmt,
): string =>
  [
    heightText(sent),
    fpsText(sent.fps, fmt),
    ...(sent.kbps ? [fmt.bitrate(sent.kbps)] : []),
  ].join(", ");

type Limit = Extract<Trouble, { max: number }>;

export const maxText = ({ kind, max }: Limit, fmt: Fmt): string =>
  kind === "kbps"
    ? fmt.bitrate(max)
    : kind === "height"
      ? `${max}p`
      : fpsText(max, fmt);

/** What goes over the limit, in the same unit. */
export const overText = (
  { kind }: Limit,
  { out, kbps }: Arrival,
  fmt: Fmt,
): string =>
  kind === "kbps"
    ? fmt.bitrate(kbps!)
    : kind === "height"
      ? heightText(out!)
      : fpsText(out!.fps, fmt);

/** What was measured of the internet, without decimals nobody needs: "34 Mbps". */
export const uploadText = (mbps: number, fmt: Fmt): string =>
  `${mbps < 10 ? fmt.dec(mbps) : fmt.num(Math.round(mbps))} Mbps`;

export const namesOf = (targets: Target[], t: I18n["t"]): string[] =>
  targets.map((one) => one.name || platformName(one.platformId, t));
