import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { framePoint } from "../../lib/bestMoments";
import { readFrames } from "../../lib/recordedFrame";
import type { ReplayIndex } from "../../lib/replay";
import type { ReportMoment } from "../../lib/reportMoments";

/** The recording may still be on its way to be playable when the live has just ended. */
const AGAIN_MS = [3_000, 10_000, 30_000];

/** The picture of each moment, by its id; `null` for one that could not be read. */
export function useMomentFrames(
  /** The report that has them. */
  session: string | undefined,
  moments: readonly ReportMoment[],
  replay: ReplayIndex | null,
): Record<string, string | null | undefined> {
  const [frames, setFrames] = useState<Record<string, string | null>>({});
  useEffect(() => {
    if (!session || !replay) return;
    let missing = moments.flatMap((moment) => {
      const point = framePoint(moment, replay);
      return point ? [{ id: moment.id, point }] : [];
    });
    if (missing.length === 0) return;
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let reading = false;
    const read = async () => {
      if (reading || missing.length === 0) return;
      reading = true;
      clearTimeout(timer);
      const asked = missing;
      try {
        await readFrames(
          asked.map(({ point }) => point),
          stop.signal,
          (picture, index) => {
            const { id } = asked[index];
            missing = missing.filter((one) => one.id !== id);
            setFrames((now) => ({ ...now, [id]: picture }));
          },
        );
      } catch {
        if (stop.signal.aborted) return;
        const wait = AGAIN_MS[tries++];
        if (wait !== undefined) timer = setTimeout(() => void read(), wait);
        else
          setFrames((now) => ({
            ...now,
            ...Object.fromEntries(missing.map(({ id }) => [id, null])),
          }));
      } finally {
        reading = false;
      }
    };
    void read();
    const unsubscribe = api.subscribeRecordingReplay(({ id }) => {
      if (id === session) void read();
    });
    return () => {
      stop.abort();
      clearTimeout(timer);
      unsubscribe();
    };
  }, [session, moments, replay]);
  return frames;
}
