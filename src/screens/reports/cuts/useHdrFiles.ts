import { useEffect, useState } from "react";
import { api } from "../../../lib/api";
import type { ClipSegmentSlice } from "../../../lib/api";

/**
 * Finds out which of the files these cuts come from are in HDR, one at a time and again each time the
 * cuts are opened. Saving does not wait for it: what comes out tells the same.
 */
export function useHdrFiles(slices: readonly ClipSegmentSlice[]) {
  const [told, setTold] = useState<ReadonlyMap<string, boolean>>(new Map());
  const next = slices.find(({ path }) => !told.has(path))?.path;
  useEffect(() => {
    if (next === undefined) return;
    let current = true;
    void api
      .clipOnlyCopied(next)
      // A file that cannot be read says why when the cut is saved.
      .catch(() => false)
      .then((hdr) => {
        if (current) setTold((all) => new Map(all).set(next, hdr));
      });
    return () => {
      current = false;
    };
  }, [next]);
  /** Whether some part of a cut is in HDR, as far as it is known. */
  return (parts: readonly ClipSegmentSlice[]): boolean =>
    parts.some(({ path }) => told.get(path));
}
