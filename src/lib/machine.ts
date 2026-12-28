import { addLoss, type FrameLoss } from "./frameLoss";
import type { ObsStats } from "./types";

/** The same mark the report uses to call a resource the cause of a problem. */
const FULL_PCT = 92;
const EASY_CPU = 70;
const EASY_GPU = 85;
const EASY_MEMORY = 85;

/**
 * Adds the frames OBS skipped since the last read. OBS counts from when it opened, so the first
 * read says nothing about now, and a smaller count means that OBS opened again.
 */
export function markSkips(
  losses: readonly FrameLoss[],
  before: ObsStats | undefined,
  now: ObsStats | undefined,
  at: number,
): readonly FrameLoss[] {
  if (!before || !now) return losses;
  const frames =
    Math.max(0, now.renderSkipped - before.renderSkipped) +
    Math.max(0, now.outputSkipped - before.outputSkipped);
  return addLoss(losses, frames, at);
}

export interface MachineLoad {
  cpu?: number;
  gpu?: number;
  memoryPct?: number;
  /** OBS is losing frames now. */
  skipping: boolean;
}

export type MachineVerdict = {
  /**
   * A game uses all of the graphics card on purpose, so a full one alone is no problem; what
   * tells is OBS losing frames.
   */
  level: "easy" | "coping" | "strained" | "losing" | "unknown";
  /** What is full, when something is. */
  full: "cpu" | "gpu" | "memory" | null;
};

export function machineVerdict({
  cpu,
  gpu,
  memoryPct,
  skipping,
}: MachineLoad): MachineVerdict {
  const over = (value: number | undefined) => (value ?? 0) >= FULL_PCT;
  const full = over(cpu)
    ? "cpu"
    : over(gpu)
      ? "gpu"
      : over(memoryPct)
        ? "memory"
        : null;
  if (skipping) return { level: "losing", full };
  if (cpu === undefined) return { level: "unknown", full: null };
  if (full === "cpu" || over(memoryPct))
    return { level: "strained", full: full === "cpu" ? "cpu" : "memory" };
  return {
    level:
      cpu < EASY_CPU && (gpu ?? 0) < EASY_GPU && (memoryPct ?? 0) < EASY_MEMORY
        ? "easy"
        : "coping",
    full: null,
  };
}
