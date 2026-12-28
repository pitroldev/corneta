import { addLoss, type FrameLoss } from "./frameLoss";
import {
  signInHelps,
  targetBlockers,
  type Listed,
  type ReadinessContext,
} from "./readiness";
import type { EngineSnapshot, PlatformId, Target, TargetStatus } from "./types";
import type { TargetIssue } from "./validation";

/** A live is on the air, or on its way there. */
export const isRunning = ({ state }: Pick<EngineSnapshot, "state">) =>
  state === "live" || state === "starting";

export interface LiveTarget {
  id: string;
  name: string;
  platformId: PlatformId;
  /** The channel of its platform's account, instead of one that only has its key here. */
  ownChannel: boolean;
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
      .map((t) => [t.targetId, t.name, t.platformId, t.ownChannel])
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

const readSignature = (signature: string) =>
  JSON.parse(signature) as [string, string, PlatformId, boolean][];

/**
 * The destinations this live streams, in the order the user arranged them. A destination switched
 * off or removed mid-live keeps its row while it transmits.
 */
export function liveTargetRows(
  signature: string,
  configTargets: Target[],
): LiveTarget[] {
  const order = new Map(configTargets.map((t, index) => [t.id, index]));
  const rows = readSignature(signature).map(
    ([id, name, platformId, ownChannel]) => ({
      id,
      name,
      platformId,
      ownChannel,
    }),
  );
  const position = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  return rows.sort((a, b) => position(a.id) - position(b.id));
}

/**
 * The list as this live has it, whatever was turned on, turned off, moved or removed since it
 * started. An account belongs to the first destination of its platform, so its channel comes first.
 */
export const streamedTargets = (signature: string, configTargets: Target[]) =>
  liveTargetRows(signature, configTargets)
    .sort((a, b) => Number(b.ownChannel) - Number(a.ownChannel))
    .map((row) => ({ ...row, enabled: true }));

/** Like `signInHelps`, with the account taken by a destination of this live until it ends. */
export const signInHelpsNow = (
  target: Omit<Listed, "enabled">,
  signature: string,
  configTargets: Target[],
) =>
  signInHelps(target, [
    ...streamedTargets(signature, configTargets),
    ...configTargets,
  ]);

export type TargetLosses = Record<string, readonly FrameLoss[]>;

/**
 * Notes the frames each destination lost since the last read. The engine only counts them up, so a
 * total that did not grow says nothing about now, and the first total a window sees may be old.
 */
export function markDrops(
  losses: TargetLosses,
  before: Record<string, TargetStatus>,
  now: Record<string, TargetStatus>,
  at: number,
): TargetLosses {
  const lost = Object.values(now).flatMap(({ targetId, droppedFrames }) => {
    const frames =
      droppedFrames - (before[targetId]?.droppedFrames ?? droppedFrames);
    return frames > 0
      ? [[targetId, addLoss(losses[targetId] ?? [], frames, at)] as const]
      : [];
  });
  return lost.length === 0
    ? losses
    : { ...losses, ...Object.fromEntries(lost) };
}

export type BitrateTrails = Record<string, readonly number[]>;
export const TRAIL_LENGTH = 12;

/** The last bitrates of each destination, which tell a steady upload from one that struggles. */
export function addBitrates(
  trails: BitrateTrails,
  before: Record<string, TargetStatus>,
  now: Record<string, TargetStatus>,
): BitrateTrails {
  const measured = Object.values(now).filter(
    ({ targetId, bitrateKbps }) =>
      bitrateKbps > 0 && bitrateKbps !== before[targetId]?.bitrateKbps,
  );
  if (measured.length === 0) return trails;
  const next = { ...trails };
  for (const { targetId, bitrateKbps } of measured)
    next[targetId] = [
      ...(trails[targetId] ?? []).slice(1 - TRAIL_LENGTH),
      bitrateKbps,
    ];
  return next;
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
  const streaming = streamedTargets(signature, configTargets);
  const live = new Set(streaming.map(({ id }) => id));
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
