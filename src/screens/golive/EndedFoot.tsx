import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { strayClicks } from "../../lib/liveBar";
import { cn } from "../../lib/utils";

/**
 * Stays in sight while the rest scrolls. Its buttons come where the ones of the live were, so the
 * second half of a double click on Cut must not press them.
 */
export function EndedFoot({
  slim,
  mouseOnBar,
  children,
}: {
  slim: boolean;
  mouseOnBar: RefObject<boolean>;
  children: ReactNode;
}) {
  const stray = useRef<ReturnType<typeof strayClicks>>(null);
  useEffect(() => {
    if (mouseOnBar.current)
      stray.current = strayClicks("ready", performance.now());
  }, [mouseOnBar]);
  return (
    <div
      data-live-bar
      onClickCapture={(event) => {
        if (stray.current?.(event.detail, performance.now()))
          event.stopPropagation();
      }}
      className={cn(
        "sticky bottom-0 z-10 mt-auto flex flex-wrap items-center bg-bg",
        slim ? "gap-2 pb-4 pt-3" : "gap-3 pb-6 pt-4",
      )}
    >
      {children}
    </div>
  );
}
