import { useCallback, useSyncExternalStore } from "react";

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below this the full menu leaves no room for the platforms and the chat side by side. */
const COMPACT_WINDOW = "(max-width: 1023px), (max-height: 719px)";
export const useCompactWindow = () => useMediaQuery(COMPACT_WINDOW);
