import { lowestCommonDenominator } from "./estimates";
import type { AppConfig } from "./types";

/** What the sound adds to the picture. */
const AUDIO_KBPS = 160;

export const MIN_KEEP_GB = 5;
/** The native settings accept no more than this. */
export const MAX_KEEP_GB = 2048;

/**
 * What an hour of recording takes. The recording is what OBS sends, saved as it comes; while that
 * is unknown, the bitrate Corneta recommends for OBS stands in.
 */
export function recordingGbPerHour(
  config: AppConfig,
  sourceKbps: number | null,
): number {
  const kbps =
    sourceKbps ||
    (lowestCommonDenominator(config).videoKbps ??
      Math.max(
        2500,
        ...config.targets
          .filter((target) => target.enabled)
          .map((target) => target.encoding.preset?.videoBitrateKbps ?? 0),
      ));
  return ((kbps + AUDIO_KBPS) * 3600) / 8 / 1024 / 1024;
}

/** Whole hours of live that fit in the space, or zero when not even one does. */
export function hoursThatFit(gb: number, gbPerHour: number): number {
  const hours = gb / gbPerHour;
  return hours < 1 ? 0 : Math.round(hours);
}

const clampKeepGb = (gb: number): number =>
  Math.min(MAX_KEEP_GB, Math.max(MIN_KEEP_GB, gb));

/** What a typed limit means; anything that is not a number leaves it as it was. */
export function typedKeepGb(text: string, now: number): number {
  const gb = Number.parseInt(text, 10);
  return Number.isNaN(gb) ? now : clampKeepGb(gb);
}

/** The next round number of a limit: short steps while it is small, long ones after. */
export function stepKeepGb(gb: number, up: boolean): number {
  const from = up ? gb : gb - 1;
  const step = from < 50 ? 5 : from < 100 ? 10 : from < 500 ? 50 : 100;
  return clampKeepGb(
    up ? (Math.floor(gb / step) + 1) * step : (Math.ceil(gb / step) - 1) * step,
  );
}
