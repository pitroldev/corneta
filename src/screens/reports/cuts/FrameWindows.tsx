import { useRef, type KeyboardEvent } from "react";
import { ChevronsLeftRight, Move } from "lucide-react";
import { OutsideShade } from "../../../components/CropStage";
import {
  editRegion,
  frameParts,
  movePart,
  regionOf,
  type FramePart,
} from "../../../lib/export/framing";
import { useT } from "../../../lib/i18n";
import type { Reframe } from "../../../lib/types";
import { cn } from "../../../lib/utils";

const percent = (fraction: number) => `${fraction * 100}%`;

/** What goes into the upright cut, over the recorded picture: drag it where it should be. */
export function FrameWindows({
  framing,
  aspect,
  hint,
  disabled,
  onFraming,
}: {
  framing: Reframe;
  /** Of the recorded picture. */
  aspect: number;
  /** Says that it can be dragged, until someone did. */
  hint: boolean;
  disabled: boolean;
  onFraming: (framing: Reframe) => void;
}) {
  const t = useT();
  const stage = useRef<HTMLDivElement>(null);
  const grab = useRef<{ part: FramePart; x: number; y: number } | null>(null);
  const parts = frameParts(framing, aspect);
  const camera = parts.length > 1;

  const onKeyDown = (part: FramePart) => (event: KeyboardEvent) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const step = event.shiftKey ? 0.1 : 0.02;
    const move = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    const { x, y } = regionOf(framing, part.id);
    onFraming(editRegion(framing, part.id, { x: x + move[0], y: y + move[1] }));
  };

  return (
    <div ref={stage} className="absolute inset-0">
      <OutsideShade regions={parts} dim={0.7} />
      {/* The camera is the smaller one, so it stays within reach on top. */}
      {[...parts].reverse().map((part) => {
        const { id, left, top, w, h } = part;
        const { x, y } = regionOf(framing, id);
        const Icon = h < 0.999 ? Move : ChevronsLeftRight;
        return (
          <button
            key={id}
            type="button"
            role="slider"
            // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
            tabIndex={0}
            disabled={disabled}
            aria-label={t(
              id === "camera"
                ? "cut.window.camera"
                : camera
                  ? "cut.window.game"
                  : "cut.window",
            )}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(x * 100)}
            aria-valuetext={t("cut.window.at", {
              x: Math.round(x * 100),
              y: Math.round(y * 100),
            })}
            className={cn(
              // The light theme darkens `border-brass`, which would get lost over the picture.
              "absolute grid cursor-grab touch-none place-items-center overflow-hidden border-(--color-brass) active:cursor-grabbing disabled:cursor-not-allowed",
              h < 0.999 ? "rounded-[3px] border-4" : "border-x-4",
            )}
            style={{
              left: percent(left),
              top: percent(top),
              width: percent(w),
              height: percent(h),
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              grab.current = { part, x: event.clientX, y: event.clientY };
            }}
            onPointerMove={(event) => {
              const from = grab.current;
              const box = stage.current?.getBoundingClientRect();
              if (!from || !box) return;
              onFraming(
                movePart(
                  framing,
                  from.part,
                  from.part.left + (event.clientX - from.x) / box.width,
                  from.part.top + (event.clientY - from.y) / box.height,
                ),
              );
            }}
            onLostPointerCapture={() => {
              grab.current = null;
            }}
            onKeyDown={onKeyDown(part)}
          >
            {hint && (
              <span
                className={cn(
                  "pointer-events-none inline-flex items-center gap-1.5 whitespace-nowrap bg-night/80 text-[13px] font-bold text-ink",
                  // In the corner, because there is a face in the middle.
                  id === "camera"
                    ? "place-self-start rounded-br-md px-1.5 py-0.5"
                    : "h-8 rounded-md px-2.5",
                )}
              >
                <Icon className="size-4 text-brass" aria-hidden />
                {t(id === "camera" ? "cut.camera" : "cut.drag")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
