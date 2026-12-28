import { useEffect, useMemo, useState } from "react";
import { photoSpots, takePhoto } from "../../lib/momentPhoto";
import type { Highlight } from "../../lib/report";
import type { SessionData } from "../../lib/types";

/** Undefined for a live without a photo, null while it is being taken. */
export type MomentPhoto = HTMLCanvasElement | null | undefined;

/** The photo of the best moment and, when the live has others, how to get the next one. */
export function useMomentPhoto(
  data: SessionData,
  highlights: readonly Highlight[],
  wanted: boolean,
): { photo: MomentPhoto; another?: () => void } {
  const [broken, setBroken] = useState<readonly string[]>([]);
  const spots = useMemo(
    () =>
      photoSpots(data, highlights).filter(({ path }) => !broken.includes(path)),
    [data, highlights, broken],
  );
  const [turn, setTurn] = useState(0);
  const spot = spots[turn % spots.length];
  const [taken, setTaken] = useState<{
    spot: typeof spot;
    photo: HTMLCanvasElement;
  }>();
  useEffect(() => {
    if (!wanted || !spot) return;
    const leaving = new AbortController();
    takePhoto(spot, leaving.signal).then(
      (photo) => {
        if (!leaving.signal.aborted) setTaken({ spot, photo });
      },
      () => {
        // The file may be gone, or be one this computer cannot play.
        if (!leaving.signal.aborted)
          setBroken((known) => [...known, spot.path]);
      },
    );
    return () => leaving.abort();
  }, [spot, wanted]);
  return {
    photo: !spot ? undefined : taken?.spot === spot ? taken!.photo : null,
    another: spots.length > 1 ? () => setTurn((n) => n + 1) : undefined,
  };
}
