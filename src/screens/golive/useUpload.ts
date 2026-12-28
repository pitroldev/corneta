import { useMemo } from "react";
import { bandFit, estimate } from "../../lib/estimates";
import { withoutPending } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import { useReadiness } from "../../lib/useReadiness";
import { useSource } from "../../lib/useSource";

/** The upload this live needs, without the platforms that stay out because they lack something. */
export function useUpload() {
  const config = useStore((s) => s.config!);
  const have = useStore((s) => s.uploadMbps);
  const source = useSource();
  const { pending } = useReadiness();
  return useMemo(() => {
    const { uploadKbps } = estimate(withoutPending(config, pending), source);
    return { need: uploadKbps / 1000, have, fit: bandFit(uploadKbps, have) };
  }, [config, have, source, pending]);
}
