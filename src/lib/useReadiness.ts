import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "./store";
import {
  readiness,
  readinessContext,
  type Readiness,
  type ReadinessContext,
} from "./readiness";
import type { Target } from "./types";

const NO_TARGETS: Target[] = [];

export function useReadinessContext(): ReadinessContext {
  const opensLive = useStore(
    useShallow(
      (s) => readinessContext(s.config?.settings, s.chatLogin).opensLive,
    ),
  );
  return useMemo(() => ({ opensLive }), [opensLive]);
}

export function useReadiness(): Readiness {
  const targets = useStore((s) => s.config?.targets ?? NO_TARGETS);
  const ctx = useReadinessContext();
  return useMemo(() => readiness(targets, ctx), [targets, ctx]);
}
