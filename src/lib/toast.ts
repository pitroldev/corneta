import { create } from "zustand";

export type ToastKind = "success" | "error" | "info" | "undo";
export interface ToastItem {
  id: string;
  kind: ToastKind;
  message: string;
  /** What else there is to know, one line each. */
  notes?: readonly string[];
  action?: { label: string; onClick: () => void };
  /** How long it stays while nobody is on it; `Infinity` until someone answers. */
  lasts: number;
  /** How many older things it can bring back after this one. */
  more?: number;
  /** Grows each time it starts its time again. */
  round?: number;
}

interface ToastState {
  toasts: ToastItem[];
  /** Answers which one it is, to take it away early, or null when there was no room for it. */
  push: (
    kind: ToastKind,
    message: string,
    action?: ToastItem["action"],
    duration?: number,
    extra?: { gone?: () => void; notes?: readonly string[] },
  ) => string | null;
  /** Says something else in the same notice, with all of its time again. */
  renew: (
    id: string,
    patch: Pick<ToastItem, "message" | "notes" | "more">,
  ) => void;
  /** Presses its button. */
  act: (id: string) => void;
  dismiss: (id: string) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
}

/** Keep timers outside reactive state so pause and resume do not rerender. */
interface Clock {
  handle: ReturnType<typeof setTimeout> | null;
  endsAt: number;
  left: number;
}
const clocks = new Map<string, Clock>();
/** After resume, retain enough time to reach the toast action. */
const RESUME_MIN_MS = 1500;
/** How long something deleted can still come back. */
export const UNDO_MS = 10_000;

export const useToasts = create<ToastState>((set) => {
  /** What to do once a toast leaves, however it leaves. */
  const farewells = new Map<string, () => void>();
  const sayGoodbye = (id: string) => {
    clocks.delete(id);
    const farewell = farewells.get(id);
    farewells.delete(id);
    farewell?.();
  };
  const remove = (id: string) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    sayGoodbye(id);
  };
  const find = (id: string) =>
    useToasts.getState().toasts.find((item) => item.id === id);
  const arm = (id: string, ms: number) => {
    clocks.set(id, {
      handle: ms < Infinity ? setTimeout(() => remove(id), ms) : null,
      endsAt: performance.now() + ms,
      left: ms,
    });
  };
  return {
    toasts: [],
    push: (kind, message, action, duration = 3400, { gone, notes } = {}) => {
      const id = Math.random().toString(36).slice(2);
      const { toasts } = useToasts.getState();
      const kept = toasts.filter(
        (item) =>
          item.action ||
          action ||
          item.kind !== kind ||
          item.message !== message,
      );
      if (kept.length >= 3) {
        // What was asked and did not happen has to be told, as much as something there is to press.
        const needed = kind === "error" || !!action;
        // A way back takes all the time it was given.
        const free = kept.filter(
          (item) => item.kind !== "undo" && item.lasts < Infinity,
        );
        const leaves = free.find((item) => !item.action) ?? (needed && free[0]);
        if (leaves) kept.splice(kept.indexOf(leaves), 1);
        else if (!needed) return null;
      }
      set({
        toasts: [
          ...kept,
          { id, kind, message, notes, action, lasts: duration },
        ],
      });
      if (gone) farewells.set(id, gone);
      arm(id, duration);
      for (const item of toasts) {
        if (kept.includes(item)) continue;
        const timer = clocks.get(item.id);
        if (timer?.handle) clearTimeout(timer.handle);
        sayGoodbye(item.id);
      }
      return id;
    },
    renew: (id, patch) => {
      set(({ toasts }) => ({
        toasts: toasts.map((item) =>
          item.id === id
            ? { ...item, ...patch, round: (item.round ?? 0) + 1 }
            : item,
        ),
      }));
      const { lasts } = find(id)!;
      const clock = clocks.get(id)!;
      if (!clock.handle) {
        clock.left = lasts;
        return;
      }
      clearTimeout(clock.handle);
      arm(id, lasts);
    },
    act: (id) => {
      const pressed = find(id);
      pressed?.action?.onClick();
      // Pressing it may have renewed it, and then it stays with what is left.
      if (pressed === find(id)) useToasts.getState().dismiss(id);
    },
    dismiss: (id) => {
      const clock = clocks.get(id);
      if (clock?.handle) clearTimeout(clock.handle);
      remove(id);
    },
    pause: (id) => {
      const clock = clocks.get(id);
      if (!clock?.handle) return;
      clearTimeout(clock.handle);
      clock.handle = null;
      clock.left = Math.max(clock.endsAt - performance.now(), 0);
    },
    resume: (id) => {
      const clock = clocks.get(id);
      if (!clock || clock.handle) return;
      arm(id, Math.max(clock.left, RESUME_MIN_MS));
    },
  };
});

/** What Escape closes. A notice that holds a way back would take it along, so it is never that one. */
export const closedByEscape = (
  toasts: readonly ToastItem[],
): ToastItem | undefined =>
  [...toasts]
    .reverse()
    .find(({ kind, lasts }) => kind !== "undo" && lasts < Infinity);

/** Something deleted that can still come back. */
interface Deletion {
  message: string;
  /** What stays where it is, for as long as this one can come back. */
  notes?: readonly string[];
  bringBack: () => void;
  /** Runs once nobody can bring it back anymore. */
  forGood?: () => void;
  /** Where it was, when only so many fit there. */
  list?: string;
  /** When it was asked for, on the clock of the page. A slow disk may answer the first one last. */
  at?: number;
}

/**
 * The first one asked for comes first. One notice holds them all, so a new deletion never costs an
 * older one its time.
 */
const deletions: (Deletion & { at: number })[] = [];
let holder: string | null = null;

/** Two of them often leave something in the same folder. */
const allNotes = () => [
  ...new Set(deletions.flatMap(({ notes }) => notes ?? [])),
];

function holdDeletions(): void {
  const { renew, dismiss } = useToasts.getState();
  const last = deletions[deletions.length - 1];
  if (last)
    renew(holder!, {
      message: last.message,
      notes: allNotes(),
      more: deletions.length - 1,
    });
  else dismiss(holder!);
}

export const toast = {
  success: (m: string) => useToasts.getState().push("success", m),
  error: (m: string) =>
    useToasts
      .getState()
      .push("error", m, undefined, m.length > 60 ? 10000 : 6000),
  info: (m: string, lasts?: number) =>
    useToasts.getState().push("info", m, undefined, lasts),
  action: (m: string, label: string, onClick: () => void) =>
    useToasts.getState().push("info", m, { label, onClick }, 6000),
  errorAction: (m: string, label: string, onClick: () => void) =>
    useToasts.getState().push("error", m, { label, onClick }, 15000),
  /** For a way back that failed: what it holds would be lost with the notice, so this one waits. */
  stuck: (m: string, label: string, onClick: () => void) =>
    useToasts.getState().push("error", m, { label, onClick }, Infinity),
  /** Says what has just changed and holds the way back for ten seconds. */
  undo: (m: string, label: string, bringBack: () => void) =>
    useToasts
      .getState()
      .push("undo", m, { label, onClick: bringBack }, UNDO_MS),
  /**
   * The same for something deleted. The last one deleted comes back first, and ten seconds after it
   * all of them leave for good.
   */
  deleted: (
    { at = performance.now(), ...deletion }: Deletion,
    label: string,
  ) => {
    const later = deletions.findIndex((other) => other.at > at);
    deletions.splice(later < 0 ? deletions.length : later, 0, {
      ...deletion,
      at,
    });
    if (holder) return holdDeletions();
    const onClick = () => {
      deletions.pop()?.bringBack();
      if (deletions.length > 0) holdDeletions();
    };
    holder = useToasts
      .getState()
      .push("undo", deletion.message, { label, onClick }, UNDO_MS, {
        gone: () => {
          holder = null;
          for (const { forGood } of deletions.splice(0)) forGood?.();
        },
        notes: allNotes(),
      });
  },
  /** How many things deleted from a list can still come back to it. */
  leaving: (list: string) =>
    deletions.filter((deletion) => deletion.list === list).length,
  /** Something new took the place of the first one deleted from a list. */
  placeTaken: (list: string) => {
    const at = deletions.findIndex((deletion) => deletion.list === list);
    if (at < 0) return;
    deletions.splice(at, 1)[0].forGood?.();
    holdDeletions();
  },
};
