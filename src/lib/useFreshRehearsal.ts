import { useEffect } from "react";
import { sameRehearsal } from "./rehearsal";
import { useStore } from "./store";

/** Drops the result of a rehearsal as soon as something it tried changes. */
export const dropOldRehearsal = () =>
  useStore.subscribe((now, before) => {
    if (now.rehearsal && !sameRehearsal(before, now)) now.clearRehearsal();
  });

export function useFreshRehearsal() {
  // The first setup shows a result of its own.
  const setupOpen = useStore((s) => s.setupOpen);
  useEffect(() => useStore.getState().clearRehearsal, [setupOpen]);
  useEffect(dropOldRehearsal, []);
}
