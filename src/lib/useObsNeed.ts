import { useRef } from "react";
import { keepNeed, obsNeed, type ObsNeed } from "./obsNeed";
import { useStore } from "./store";
import { useEncoder } from "./useEncoder";

export function useObsNeed(): ObsNeed {
  const { app } = useEncoder();
  const check = useStore((s) => s.obs);
  const env = useStore((s) => s.obsEnv);
  const manual = useStore((s) => s.config?.settings.obsManual ?? false);
  const autoStart = useStore((s) => s.config?.settings.autoStartObs ?? true);
  const known = useRef<ObsNeed>("checking");
  const now = obsNeed({ app, check, env, manual, autoStart });
  known.current = keepNeed(known.current, now, check);
  return known.current;
}
