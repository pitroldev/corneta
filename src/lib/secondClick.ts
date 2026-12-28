/**
 * A list closes the gap of what was deleted at once, so the second half of a double click falls on
 * whatever moved under the mouse, which is often the next trash can.
 */

/** Longer than a double click usually is. */
const SECOND_CLICK_MS = 600;
/** The hand moves a little between the two halves. */
const SAME_PLACE_PX = 10;

interface Click {
  x: number;
  y: number;
  at: number;
}

export const isSecondClick = (first: Click, next: Click) =>
  next.at - first.at < SECOND_CLICK_MS &&
  Math.hypot(next.x - first.x, next.y - first.y) <= SAME_PLACE_PX;

let latest: Click | null = null;
let deleting: Click | null = null;

/** Called by the click that deletes something: a quick one after it, in the same place, does nothing. */
export function ignoreSecondClick(): void {
  deleting = latest;
}

if (typeof window !== "undefined")
  window.addEventListener(
    "click",
    (event) => {
      // The keyboard also clicks, and always on what has the focus.
      if (event.detail === 0) return;
      const click = {
        x: event.clientX,
        y: event.clientY,
        at: event.timeStamp,
      };
      if (deleting && isSecondClick(deleting, click)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else {
        latest = click;
        deleting = null;
      }
    },
    true,
  );
