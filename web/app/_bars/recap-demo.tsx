"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BRASS } from "./bars";
import { useCalm, useSeen } from "./hooks";
import { photo } from "./picture";
import { useScene, type Scene } from "./scene";
import { Slots } from "./slots";

type Span = "month" | "year";

export interface RecapCopy {
  posters: Record<Span, string>;
  alts: Record<Span, string>;
  pick: Record<Span, string>;
  menu: string;
}

const SPANS: readonly Span[] = ["month", "year"];
/** The bars stand as a chart of the days for a moment before they close into the poster. */
const CHART = 1100;

/** Seven bars that close into the picture the app makes of a whole month, or of a year. */
export function RecapDemo({
  copy,
  children,
}: {
  copy: RecapCopy;
  children: ReactNode;
}) {
  const wall = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState<Span>("month");
  const [seen, setSeen] = useState(false);
  const [open, setOpen] = useState(false);
  const calm = useCalm();
  const closed = calm || !open;

  const scene = (which: Span): Scene => ({
    key: () => String(!!photo(copy.posters[which])),
    paint(ink, { w, h }) {
      const poster = photo(copy.posters[which]);
      ink.fillStyle = BRASS;
      ink.fillRect(0, 0, w, h);
      if (poster) ink.drawImage(poster, 0, 0, w, h);
    },
  });
  useScene("recap-month", frame, scene("month"));
  useScene("recap-year", frame, scene("year"));

  useSeen(wall, setSeen, "-24% 0px");

  // It opens while nobody is looking, to close in front of whoever arrives.
  useEffect(() => {
    if (seen) for (const which of SPANS) photo(copy.posters[which]);
    const timer = setTimeout(() => setOpen(!seen), seen ? CHART : 700);
    return () => clearTimeout(timer);
  }, [seen, copy.posters]);

  return (
    <div className="b-recap-row">
      <div className="b-recap-copy">
        {children}
        <div className="b-spans" role="group" aria-label={copy.menu}>
          {SPANS.map((which) => (
            <button
              key={which}
              type="button"
              aria-pressed={which === span}
              onClick={() => {
                setOpen(false);
                setSpan(which);
              }}
            >
              {copy.pick[which]}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={wall}
        className="b-recap-wall"
        data-dock="recap"
        data-face={closed ? "live" : "flat"}
        data-pic={`recap-${span}`}
        data-closed={closed || undefined}
        role="img"
        aria-label={copy.alts[span]}
      >
        <div ref={frame} data-frame="" />
        {/* The black bar would not show on the black of the page. */}
        <Slots
          each={({ id }) => (id === "x" ? { "data-tone": "cream" } : {})}
        />
      </div>
    </div>
  );
}
