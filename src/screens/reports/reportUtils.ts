import { presetOf } from "../../lib/platforms";
import type { ChannelStats } from "../../lib/report";
import type { MessageKey } from "../../lib/i18n";

export const MODE_KEY: Record<string, MessageKey> = {
  "per-platform": "reports.mode.perPlatform",
  passthrough: "reports.mode.passthrough",
  hybrid: "reports.mode.hybrid",
};

export const platformColor = (platformId: string): string =>
  presetOf(platformId).color;

function lighten(hex: string, amount: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match || amount <= 0) return hex;
  const value = parseInt(match[1], 16);
  return `#${[(value >> 16) & 255, (value >> 8) & 255, value & 255]
    .map((channel) =>
      Math.round(channel + (255 - channel) * Math.min(amount, 0.75))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function channelColors(
  channels: ChannelStats[],
): Record<string, string> {
  const occurrence: Record<string, number> = {};
  const colors: Record<string, string> = {};
  for (const channel of channels) {
    const index = occurrence[channel.platform] ?? 0;
    occurrence[channel.platform] = index + 1;
    colors[channel.key] = lighten(platformColor(channel.platform), index * 0.3);
  }
  return colors;
}

export function relativeTime(startedAt: number, timestamp: number): string {
  const seconds = Math.max(0, Math.round((timestamp - startedAt) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return hours > 0
    ? `${hours}:${minutes}:${remainder}`
    : `${minutes}:${remainder}`;
}

/** Position of the reading at an instant, or of the first one after it. */
export function sampleAt(
  samples: readonly { t: number }[],
  epoch: number,
): number {
  let low = 0;
  let high = samples.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (samples[middle].t < epoch) low = middle + 1;
    else high = middle;
  }
  return Math.max(0, Math.min(low, samples.length - 1));
}

export const focusOnMount = (node: HTMLElement | null) =>
  node?.focus({ preventScroll: true });

/** What kept a live from being recorded, as far as its report can tell. */
export function unrecordedCause(
  reason: string | undefined,
  recordsNow: boolean,
): "off" | "on" | "disk" | "folder" | "failed" {
  switch (reason) {
    case "disk":
      return "disk";
    case "noDir":
      return "folder";
    case "died":
    case "giveup":
      return "failed";
    default:
      return recordsNow ? "on" : "off";
  }
}
