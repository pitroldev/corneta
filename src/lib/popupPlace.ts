const GAP = 6;
const EDGE = 8;

interface Size {
  width: number;
  height: number;
}

/**
 * Where a box goes next to its button: under it, or above when only there it fits, and never past
 * the edges of the window.
 */
export function popupPlace(
  button: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  box: Size,
  view: Size,
  align: "start" | "end",
): { left: number; top: number } {
  const within = (value: number, size: number, room: number) =>
    Math.max(EDGE, Math.min(value, room - size - EDGE));
  const under = button.bottom + GAP;
  const above = button.top - GAP - box.height;
  const fitsUnder = under + box.height + EDGE <= view.height;
  return {
    left: within(
      align === "end" ? button.right - box.width : button.left,
      box.width,
      view.width,
    ),
    top: within(
      fitsUnder || above < EDGE ? under : above,
      box.height,
      view.height,
    ),
  };
}
