"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LOOK_CELLS, LOOKS, type Look, type LookPiece } from "@/lib/looks";
import { useCalm, useSeen } from "./hooks";
import { cover, drawCamera, photo, shot } from "./picture";
import { useScene, type Ink, type Scene, type Stage } from "./scene";
import { Slots } from "./slots";

export interface LookCopy {
  names: Record<Look, string>;
  /** Address of the picture with the pieces of each style. */
  sheets: Record<Look, string>;
  menu: string;
  /** Takes {name}. */
  alt: string;
}

/** How long each style stays up while the visitor only watches. */
const TURN = 3400;

/** Where a piece sits: width, then the distance to the sides of the picture. */
type Place = readonly [width: number, x: "left" | "right", y: number];

/** `y` counts from the top when positive and from the bottom when negative. */
function drawPiece(
  ink: Ink,
  sheet: ImageBitmap,
  piece: LookPiece,
  { x: left, w: room, y: top, h: tall }: Stage["view"],
  [w, side, y]: Place,
  edge: number,
) {
  const { x, y: from, w: across, h: down, shape } = LOOK_CELLS[piece];
  const h = w * shape;
  ink.drawImage(
    sheet,
    x * sheet.width,
    from * sheet.height,
    across * sheet.width,
    down * sheet.height,
    left + (side === "left" ? edge : room - edge - w),
    top + (y < 0 ? tall + y - h : y),
    w,
    h,
  );
}

/** The stream with the chat, an alert and the counter in one of the app's styles. */
function paintLook(ink: Ink, { w, h, view }: Stage, src: string) {
  const sheet = photo(src);
  const upright = view.w < view.h * 1.2;
  cover(
    ink,
    shot("game"),
    { x: 0, y: 0, w, h },
    upright ? [0.52, 0.5] : [0.5, 0.4],
  );
  if (upright) {
    if (!sheet) return;
    const edge = view.w * 0.03;
    const counter = view.w * 0.46;
    const room = view.h - counter * LOOK_CELLS.counter.shape - edge * 3;
    const chat = Math.min(view.w * 0.88, room / LOOK_CELLS.chat.shape);
    const draw = (piece: LookPiece, place: Place) =>
      drawPiece(ink, sheet, piece, view, place, edge);
    draw("counter", [counter, "left", edge]);
    draw("chat", [chat, "left", -edge]);
    return;
  }
  const unit = Math.min(view.w, view.h * 2.15);
  const edge = unit * 0.022;
  const side = unit * 0.21;
  drawCamera(ink, {
    x: view.x + view.w - edge - side,
    y: view.y + view.h - edge - side * 0.75,
    w: side,
    h: side * 0.75,
  });
  if (!sheet) return;
  const draw = (piece: LookPiece, place: Place) =>
    drawPiece(ink, sheet, piece, view, place, edge);
  draw("counter", [unit * 0.27, "left", edge]);
  draw("alert", [unit * 0.4, "right", edge]);
  draw("chat", [unit * 0.45, "left", -edge]);
}

/** One stream changing its look: every pick rolls the same picture over, bar by bar. */
export function LookDemo({
  copy,
  children,
}: {
  copy: LookCopy;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [seen, setSeen] = useState(false);
  // Two pictures take turns: the bars roll from the one with the last style to the other.
  const [{ even, odd, turn }, setPair] = useState<{
    even: Look;
    odd: Look;
    turn: number;
  }>({ even: LOOKS[0], odd: LOOKS[1], turn: 0 });
  const calm = useCalm();
  const now = turn % 2 ? odd : even;

  const scene = (look: Look): Scene => ({
    needs: ["game.win", "caio"],
    key: () => `${look}|${!!photo(copy.sheets[look])}`,
    paint: (ink, stage) => paintLook(ink, stage, copy.sheets[look]),
  });
  useScene("look-even", frame, scene(even));
  useScene("look-odd", frame, scene(odd));

  const wear = (look: Look) =>
    setPair((pair) =>
      (pair.turn % 2 ? pair.odd : pair.even) === look
        ? pair
        : {
            ...pair,
            [pair.turn % 2 ? "even" : "odd"]: look,
            turn: pair.turn + 1,
          },
    );

  useSeen(root, setSeen, "-30% 0px");

  useEffect(() => {
    if (!seen) return;
    for (const look of LOOKS) photo(copy.sheets[look]);
  }, [seen, copy.sheets]);

  useEffect(() => {
    if (!seen || calm || touched.current) return;
    const next = LOOKS[(LOOKS.indexOf(now) + 1) % LOOKS.length];
    const timer = setTimeout(() => {
      if (!touched.current) wear(next);
    }, TURN);
    return () => clearTimeout(timer);
  }, [seen, calm, now]);

  return (
    <div ref={root} className="b-look">
      <div
        className="b-wall b-look-wall"
        data-dock="look"
        data-face="live"
        data-pic={turn % 2 ? "look-odd" : "look-even"}
        data-cap=""
        role="img"
        aria-label={copy.alt.replace("{name}", copy.names[now])}
      >
        <div ref={frame} data-frame="" data-view="" />
        <Slots />
      </div>
      <div className="b-looks" role="group" aria-label={copy.menu}>
        {LOOKS.map((look) => (
          <button
            key={look}
            type="button"
            aria-pressed={look === now}
            onClick={() => {
              touched.current = true;
              wear(look);
            }}
          >
            {copy.names[look]}
          </button>
        ))}
      </div>
      <div className="b-foot">{children}</div>
    </div>
  );
}
