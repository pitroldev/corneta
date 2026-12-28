import { SUB_KINDS } from "./lives";
import type { AlertStats, ChannelStats, ReportAnalysis } from "./report";
import type { AlertKind } from "./types";

/** The alerts of a live by kind, without the ones whose count the top of the report already tells. */
export function communityAlerts(
  { byKind }: Pick<AlertStats, "byKind">,
  followersNet: boolean,
): Record<string, number> {
  const subs = SUB_KINDS.filter((kind) => byKind[kind]);
  return Object.fromEntries(
    Object.entries(byKind).filter(([kind]) => {
      // Bits are told by how many, not by how many times someone sent them.
      if (kind === "bits") return false;
      if (kind === "follow") return followersNet;
      return !SUB_KINDS.includes(kind as AlertKind) || subs.length > 1;
    }),
  );
}

/** The raid to name below the counts; a single one is told already when it is a moment of the live. */
export function raidToName({
  alerts: { raids, topRaid },
  highlights,
}: {
  alerts: Pick<AlertStats, "raids" | "topRaid">;
  highlights: readonly Pick<ReportAnalysis["highlights"][number], "kind">[];
}): AlertStats["topRaid"] {
  return topRaid?.amount &&
    (raids > 1 || !highlights.some(({ kind }) => kind === "raid"))
    ? topRaid
    : undefined;
}

/** The part of the audience each channel had, in whole percent that still add up to 100. */
export function audienceShares(
  channels: readonly Pick<ChannelStats, "key" | "sharePct">[],
): ReadonlyMap<string, number> {
  const parts = channels.flatMap(({ key, sharePct }) => {
    if (sharePct === null) return [];
    const tenths = Math.round(sharePct * 10);
    return [{ key, tenths, pct: Math.floor(tenths / 10) }];
  });
  const sum = (part: "tenths" | "pct") =>
    parts.reduce((total, one) => total + one[part], 0);
  const left = Math.round(sum("tenths") / 10) - sum("pct");
  [...parts]
    .sort((a, b) => (b.tenths % 10) - (a.tenths % 10) || a.tenths - b.tenths)
    .slice(0, left)
    .forEach((part) => part.pct++);
  return new Map(parts.map(({ key, pct }) => [key, pct]));
}
