import { useEffect, useState } from "react";
import { api } from "./api";
import { useStore } from "./store";
import type { CameraStatus } from "./types";

/** How the phone camera is, or null while it is off. */
export function useCameraStatus() {
  const enabled = useStore((s) => s.config?.settings.phoneCameraEnabled);
  const [status, setStatus] = useState<CameraStatus | null>(null);
  useEffect(() => {
    if (enabled) return api.subscribeCamera(setStatus);
  }, [enabled]);
  return enabled ? status : null;
}
