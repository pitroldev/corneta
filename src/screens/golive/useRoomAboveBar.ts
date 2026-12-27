import { useLayoutEffect, useState, type RefObject } from "react";

const GAP = 12;
/** The header, the field to write in and a few messages. */
const LEAST = 208;
/** Below the platforms, a taller chat would push the rest of the page away. */
const MOST_BELOW = 448;

export interface Room {
  height: number;
  /** Where the element stops, so that its end stays in sight even when `height` is the least. */
  bottom: number;
}

export function roomAboveBar(at: {
  /** Where the element begins before the page scrolls. */
  top: number;
  page: number;
  /** What the page leaves empty after its content. */
  padding: number;
  bar: number;
  beside: boolean;
}): Room {
  const free = Math.floor(at.page - at.bar - at.top - GAP);
  return {
    height: Math.max(LEAST, at.beside ? free : Math.min(free, MOST_BELOW)),
    bottom: Math.ceil(at.bar - at.padding + GAP),
  };
}

/** The live bar covers the end of the page, where a chat shows its newest messages. */
export function useRoomAboveBar(
  element: RefObject<HTMLElement | null>,
  active: boolean,
): Room | undefined {
  const [room, setRoom] = useState<Room>();
  useLayoutEffect(() => {
    const self = element.current;
    const before = self?.previousElementSibling;
    const page = self?.closest<HTMLElement>("#screen-scroll");
    const bar = page?.querySelector<HTMLElement>("[data-live-bar]");
    if (!active || !self || !before || !page || !bar) {
      setRoom(undefined);
      return;
    }
    const measure = () => {
      const column = before.getBoundingClientRect();
      const beside = column.right <= self.getBoundingClientRect().left;
      const gap = parseFloat(getComputedStyle(self.parentElement!).rowGap) || 0;
      const next = roomAboveBar({
        top:
          (beside ? column.top : column.bottom + gap) -
          page.getBoundingClientRect().top +
          page.scrollTop,
        page: page.clientHeight,
        padding: parseFloat(getComputedStyle(page).paddingBottom) || 0,
        bar: bar.offsetHeight,
        beside,
      });
      setRoom((now) =>
        now?.height === next.height && now.bottom === next.bottom ? now : next,
      );
    };
    // The page's content changes height when a warning appears above the element.
    const observer = new ResizeObserver(measure);
    for (const part of [page, page.firstElementChild, before, bar])
      if (part) observer.observe(part);
    return () => observer.disconnect();
  }, [element, active]);
  return room;
}
