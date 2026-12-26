import type { ReactNode } from "react";
import type { FullLook } from "../../../overlay/options";
import { drawingOf, isDrawn, type DrawnShape } from "../../../overlay/shapes";

type Shape = FullLook["shape"];

/** Shapes the overlays draw with plain CSS, sketched here by hand. */
const PLAIN: Record<Exclude<Shape, DrawnShape>, ReactNode> = {
  none: null,
  box: <rect x="4" y="5" width="48" height="24" rx="6" />,
  pill: <rect x="4" y="5" width="48" height="24" rx="12" />,
  balloon: (
    <path d="M10 4h36a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H22c-2 4-6 6-11 7 2-2 3-4 3-7h-4a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6z" />
  ),
  band: <rect y="7" width="56" height="20" />,
  fade: (
    <>
      <path d="M10 5h16v24H10a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6z" />
      <rect x="26" y="5" width="9" height="24" opacity=".7" />
      <rect x="35" y="5" width="8" height="24" opacity=".4" />
      <rect x="43" y="5" width="9" height="24" opacity=".15" />
    </>
  ),
  skew: <path d="M12 5h40l-8 24H4z" />,
  line: <rect x="4" y="25" width="48" height="4" />,
  sketch: (
    <path
      d="M7 8c13-3 28 0 43-2-1 7 1 13-1 21-14 2-29-1-43 1 2-7-1-13 1-22zm-2 3C20 8 36 8 51 9"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  ),
  stack: (
    <>
      <rect x="10" y="10" width="42" height="20" rx="4" opacity=".3" />
      <rect x="7" y="7" width="42" height="20" rx="4" opacity=".55" />
      <rect x="4" y="4" width="42" height="20" rx="4" />
    </>
  ),
  card: (
    <>
      <rect x="4" y="4" width="48" height="26" rx="5" />
      <rect x="4" y="11" width="48" height="2" className="fill-(--tile)" />
    </>
  ),
  window: (
    <>
      <rect x="4" y="4" width="48" height="26" />
      <rect x="6" y="11" width="44" height="17" className="fill-(--tile)" />
      <rect x="44" y="6" width="4" height="3" className="fill-(--tile)" />
    </>
  ),
  panel: <rect x="4" y="2" width="48" height="30" rx="5" />,
};
/** What stands for the text sits on nothing, so it takes the colour of the lines. */
const BARE: readonly Shape[] = ["none", "line", "sketch", "brackets", "window"];

/** How far down the text goes where it is not in the middle. */
const LINE_AT: Partial<Record<Shape, number>> = {
  card: 18,
  window: 18,
  stack: 12,
};

const words = (y: number, wide: number) => (
  <>
    <rect x="13" y={y} width="9" height="4" rx="2" />
    <rect x="25" y={y} width={wide} height="4" rx="2" opacity=".75" />
  </>
);

export function ShapeArt({ shape }: { shape: Shape }) {
  const text =
    shape === "panel" ? (
      <>
        {words(8, 18)}
        {words(15, 12)}
        {words(22, 16)}
      </>
    ) : (
      words(LINE_AT[shape] ?? 15, 18)
    );
  return (
    <svg viewBox="0 0 56 34" className="h-8 fill-current" aria-hidden>
      {isDrawn(shape) ? (
        <path
          d={drawingOf(shape).path(48, 24, 9)}
          transform="translate(4 5)"
          {...(shape === "brackets" && {
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 2.5,
          })}
        />
      ) : (
        PLAIN[shape]
      )}
      <g className={BARE.includes(shape) ? undefined : "fill-(--tile)"}>
        {text}
      </g>
    </svg>
  );
}
