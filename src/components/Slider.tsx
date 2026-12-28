import { useRef, useState } from "react";
import * as RSlider from "@radix-ui/react-slider";
import { cn } from "../lib/utils";

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onPreview,
  suffix,
  showValue = true,
  formatValue,
  track,
  disabled = false,
  "aria-label": ariaLabel,
  className,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Receives the value once per drag or key press, so persisted settings are written once. */
  onChange: (v: number) => void;
  /** Receives every step while dragging, then `null` when the drag ends. */
  onPreview?: (v: number | null) => void;
  suffix?: string;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  /** CSS background of the whole track, for sliders whose positions mean a color. */
  track?: string;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}) {
  const [dragged, setDragged] = useState<number | null>(null);
  const dragging = useRef(false);
  function endPreview() {
    if (!dragging.current) return;
    dragging.current = false;
    setDragged(null);
    onPreview?.(null);
  }
  const shown = dragged ?? value;
  return (
    <div
      className={cn(
        "flex items-center gap-2.5",
        disabled && "opacity-40",
        className,
      )}
    >
      <RSlider.Root
        min={min}
        max={max}
        step={step}
        value={[shown]}
        disabled={disabled}
        onPointerDownCapture={() => {
          if (!disabled) dragging.current = true;
        }}
        onLostPointerCapture={endPreview}
        onPointerCancel={endPreview}
        onValueChange={(v) => {
          // Radix can report a keyboard change after its commit. Only pointer drags need a preview.
          if (!dragging.current) return;
          setDragged(v[0]);
          onPreview?.(v[0]);
        }}
        onValueCommit={(v) => {
          endPreview();
          if (v[0] !== value || onPreview) onChange(v[0]);
        }}
        // The line and the thumb take 32 px of touch around the 16 they draw.
        className="relative flex h-4 flex-1 cursor-pointer touch-none select-none items-center before:absolute before:inset-x-0 before:-inset-y-2 disabled:cursor-not-allowed"
      >
        <RSlider.Track
          style={{ background: track }}
          className={cn(
            "relative flex-1 rounded-full bg-surface-3",
            track ? "h-3" : "h-1.5",
          )}
        >
          {!track && (
            <RSlider.Range className="absolute h-full rounded-full bg-brass-text" />
          )}
        </RSlider.Track>
        <RSlider.Thumb
          aria-label={ariaLabel}
          // Expose the displayed value and unit to assistive technology.
          aria-valuetext={
            formatValue
              ? formatValue(shown)
              : suffix != null
                ? `${shown}${suffix}`
                : undefined
          }
          className={cn(
            "relative block size-4 rounded-[3px] border-2 border-brass-ink bg-brass outline-none after:absolute after:-inset-2.5",
            "pop-sm transition-transform hover:scale-110",
            "focus-visible:ring-2 focus-visible:ring-brass",
          )}
        />
      </RSlider.Root>
      {showValue && (
        <span className="min-w-10 shrink-0 text-right text-xs font-bold tabular-nums text-ink-muted">
          {shown}
          {suffix ?? ""}
        </span>
      )}
    </div>
  );
}
