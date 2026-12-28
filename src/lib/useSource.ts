import { useMemo } from "react";
import { sourceOf, type QualitySource } from "./quality";
import { useStore } from "./store";
import { useEncoder } from "./useEncoder";

/** What this PC knows of the video going in and out, so every screen counts the same. */
export function useSource(): QualitySource {
  const fromObs = useEncoder().app === "obs";
  const stream = useStore((s) => s.obsStream);
  const liveCodec = useStore((s) =>
    s.obs && s.obs !== "loading" ? s.obs.videoCodec : undefined,
  );
  const encoders = useStore((s) => s.encoders);
  const evensVolume = useStore(
    (s) => s.config?.settings.loudnessNormalize ?? false,
  );
  return useMemo(
    () =>
      sourceOf({
        fromObs,
        stream,
        liveCodec,
        encoders,
        evensVolume,
        cpuThreads: navigator.hardwareConcurrency,
      }),
    [fromObs, stream, liveCodec, encoders, evensVolume],
  );
}
