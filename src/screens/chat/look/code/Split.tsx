import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "../../../../lib/utils";

/** Neither side can take more than this from the other. */
const [LEAST, MOST] = [0.2, 0.8];
const STEP = 0.05;
const KEYS: Record<string, number> = {
  ArrowUp: -STEP,
  ArrowLeft: -STEP,
  ArrowDown: STEP,
  ArrowRight: STEP,
};
const within = (share: number) => Math.min(MOST, Math.max(LEAST, share));

/** Two things sharing the same room, with a bar between them to say how much is for each. */
export function Split({
  across,
  share,
  onShare,
  label,
  first,
  second,
}: {
  /** Side by side instead of one over the other. */
  across: boolean;
  /** How much of the room the first one has, from 0 to 1. */
  share: number;
  onShare: (share: number) => void;
  label: string;
  first: ReactNode;
  /** The first one has all of the room without it. */
  second: ReactNode;
}) {
  const home = useRef<HTMLDivElement>(null);
  const follow = (e: PointerEvent<HTMLElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, top, width, height } = home.current!.getBoundingClientRect();
    onShare(
      within(across ? (e.clientX - left) / width : (e.clientY - top) / height),
    );
  };
  return (
    <div
      ref={home}
      className={cn("flex min-h-0 flex-1", across ? "flex-row" : "flex-col")}
    >
      <div
        className="flex min-h-0 min-w-0 flex-col"
        style={{ flex: `${second ? share : 1} 1 0` }}
      >
        {first}
      </div>
      {second && (
        <>
          <div
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-orientation={across ? "horizontal" : "vertical"}
            aria-valuemin={LEAST * 100}
            aria-valuemax={MOST * 100}
            aria-valuenow={Math.round(share * 100)}
            onPointerDown={(e) => {
              if (e.button) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={follow}
            onKeyDown={(e) => {
              const by = KEYS[e.key];
              if (!by) return;
              e.preventDefault();
              onShare(within(share + by));
            }}
            className={cn(
              "group grid shrink-0 touch-none place-items-center rounded-sm",
              across ? "w-4 cursor-col-resize" : "h-4 cursor-row-resize",
            )}
          >
            <span
              className={cn(
                "rounded-full bg-border transition-colors group-hover:bg-brass group-focus-visible:bg-brass",
                across ? "h-10 w-1" : "h-1 w-10",
              )}
            />
          </div>
          <div
            className="flex min-h-0 min-w-0 flex-col"
            style={{ flex: `${1 - share} 1 0` }}
          >
            {second}
          </div>
        </>
      )}
    </div>
  );
}
