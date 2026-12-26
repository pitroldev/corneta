/** Undo and redo for the style editor, one step per thing the streamer did. */
import type { AppSettings } from "../../../lib/types";

export type Patch = Partial<AppSettings>;
export interface Step {
  before: Patch;
  after: Patch;
  /** Quick changes of the same control count as one step. */
  group?: string;
  at: number;
}
export interface Past {
  done: readonly Step[];
  undone: readonly Step[];
}

export const NOTHING: Past = { done: [], undone: [] };
const TOGETHER_MS = 900;
const MAX_STEPS = 100;

export const stepOf = (
  settings: AppSettings,
  after: Patch,
  group: string | undefined,
  at: number,
): Step => ({
  before: Object.fromEntries(
    Object.keys(after).map((key) => [key, settings[key as keyof AppSettings]]),
  ),
  after,
  group,
  at,
});

export function record({ done }: Past, step: Step): Past {
  const last = done[done.length - 1];
  if (
    last?.group &&
    last.group === step.group &&
    step.at - last.at < TOGETHER_MS
  )
    return {
      done: [
        ...done.slice(0, -1),
        {
          ...step,
          before: { ...step.before, ...last.before },
          after: { ...last.after, ...step.after },
        },
      ],
      undone: [],
    };
  return { done: [...done, step].slice(-MAX_STEPS), undone: [] };
}

export function undo({ done, undone }: Past): [Past, Patch] | null {
  const last = done[done.length - 1];
  if (!last) return null;
  // A later change of the same control starts a step of its own.
  const settled = { ...last, group: undefined };
  return [
    { done: done.slice(0, -1), undone: [...undone, settled] },
    last.before,
  ];
}

export function redo({ done, undone }: Past): [Past, Patch] | null {
  const next = undone[undone.length - 1];
  if (!next) return null;
  return [{ done: [...done, next], undone: undone.slice(0, -1) }, next.after];
}
