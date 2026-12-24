import { targetBlockers, type ReadinessContext } from "./readiness";
import type { PlatformId, Target, TargetStatus } from "./types";
import type { TargetIssue } from "./validation";

export interface LiveTarget {
  id: string;
  name: string;
  platformId: PlatformId;
}

/**
 * A stable digest of which destinations the engine streams. Metrics arrive several times a
 * second; the list only needs to change when a destination joins or leaves.
 */
export function liveTargetsSignature(
  targets: Record<string, TargetStatus>,
): string {
  return JSON.stringify(
    Object.values(targets)
      .map((t) => [t.targetId, t.name, t.platformId])
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

const readSignature = (signature: string) =>
  JSON.parse(signature) as [string, string, PlatformId][];

/**
 * The destinations this live streams, in the order the user arranged them. A destination switched
 * off or removed mid-live keeps its row while it transmits.
 */
export function liveTargetRows(
  signature: string,
  configTargets: Target[],
): LiveTarget[] {
  const order = new Map(configTargets.map((t, index) => [t.id, index]));
  const rows = readSignature(signature).map(([id, name, platformId]) => ({
    id,
    name,
    platformId,
  }));
  const position = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  return rows.sort((a, b) => position(a.id) - position(b.id));
}

export interface LeftOutTarget {
  target: Target;
  /** What it still needs before it can join; empty when one click is enough. */
  issues: TargetIssue[];
}

/** The destinations this live does not stream. */
export function leftOutTargets(
  signature: string,
  configTargets: Target[],
  ctx: ReadinessContext,
): LeftOutTarget[] {
  const live = new Set(readSignature(signature).map(([id]) => id));
  const streaming = configTargets
    .filter(({ id }) => live.has(id))
    .map((target) => ({ ...target, enabled: true }));
  return configTargets
    .filter(({ id }) => !live.has(id))
    .map((target) => {
      const joining = { ...target, enabled: true };
      return {
        target,
        issues: targetBlockers(joining, [...streaming, joining], ctx),
      };
    });
}
