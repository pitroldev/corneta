import { useState, type PointerEvent } from "react";
import { useStore } from "../../lib/store";
import type { Target } from "../../lib/types";

const sorted = (targets: Target[], ids: string[]): Target[] => {
  const rank = new Map(ids.map((id, at) => [id, at]));
  return [...targets].sort(
    (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
  );
};

/** Drags a row by its handle. The list shows the new order at once and keeps it on release. */
export function useSorting(targets: Target[]) {
  const reorderTargets = useStore((s) => s.reorderTargets);
  // Only the ids: a destination edited during the drag, such as its key arriving, is not undone.
  const [order, setOrder] = useState<string[] | null>(null);

  const grab = (event: PointerEvent<HTMLElement>, id: string) => {
    const list = event.currentTarget.closest("ul");
    if (!event.isPrimary || event.button !== 0 || !list) return;
    const pointer = event.pointerId;
    list.setPointerCapture(pointer);
    const start = targets.map((one) => one.id);
    const from = start.indexOf(id);
    const middles = Array.from(list.querySelectorAll("[data-row]"), (row) => {
      const { top, height } = row.getBoundingClientRect();
      return top + height / 2;
    });
    let to = from;
    let next = start;

    list.onpointermove = (move) => {
      if (move.pointerId !== pointer) return;
      const nearest = middles.reduce(
        (best, y, at) =>
          Math.abs(y - move.clientY) < Math.abs(middles[best] - move.clientY)
            ? at
            : best,
        from,
      );
      if (nearest === to) return;
      to = nearest;
      next = start.filter((one) => one !== id);
      next.splice(to, 0, id);
      setOrder(next);
    };
    const end = (release: globalThis.PointerEvent) => {
      if (release.pointerId !== pointer) return;
      list.onpointermove =
        list.onpointerup =
        list.onpointercancel =
        list.onlostpointercapture =
          null;
      setOrder(null);
      const current = useStore.getState().config?.targets;
      if (release.type === "pointerup" && to !== from && current)
        reorderTargets(sorted(current, next));
    };
    list.onpointerup = list.onpointercancel = list.onlostpointercapture = end;
  };

  return { shown: order ? sorted(targets, order) : targets, grab };
}
