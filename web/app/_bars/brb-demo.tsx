"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { borrowed } from "./clips";
import { useCalm, useSeen } from "./hooks";
import { drawPause, type PauseWords } from "./pause";
import { useScene } from "./scene";
import { Slots } from "./slots";

type Act = "sitting" | "leaving" | "paused";

/** Nina leaves the chair, OBS closes, and the app's pause screen goes out to the seven platforms. */
export function BrbDemo({
  copy,
  children,
}: {
  copy: { screen: PauseWords; close: string; open: string };
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = useRef(false);
  const [act, setAct] = useState<Act>("paused");
  const calm = useCalm();

  useScene("brb-pause", frame, {
    paint: (ink, stage) => drawPause(ink, stage, copy.screen),
  });

  const leave = (wait: number) => {
    clearTimeout(timer.current);
    if (calm) return setAct("paused");
    setAct("leaving");
    timer.current = setTimeout(() => setAct("paused"), wait);
  };

  // A wall with bars of its own is seen on its way up, and Nina is still on air then.
  useSeen(
    root,
    (near) => {
      const page = getComputedStyle(root.current!);
      if (!near || touched.current || calm) return;
      if (page.getPropertyValue("--stacked").trim() !== "1") return;
      setAct("sitting");
      // Drawn ahead of time: its lettering would hold back the first frame of the roll.
      borrowed("brb-pause")?.get();
    },
    "200% 0px",
  );

  useSeen(
    root,
    (seen) => {
      if (touched.current) return;
      clearTimeout(timer.current);
      if (seen) leave(1900);
      else if (!calm) timer.current = setTimeout(() => setAct("sitting"), 600);
    },
    "-30% 0px",
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  const away = act !== "sitting";
  return (
    <>
      <div
        ref={root}
        data-dock="brb"
        data-face="live"
        data-pic={act === "paused" ? "brb-pause" : `nina.${act}`}
        data-cap=""
        data-pill="live"
        className="b-wall b-brb-wall"
      >
        <div ref={frame} data-frame="" />
        <div data-view="" />
        <Slots />
      </div>
      <div className="b-foot">
        {children}
        <button
          type="button"
          className="b-key"
          onClick={() => {
            touched.current = true;
            clearTimeout(timer.current);
            if (away) setAct("sitting");
            else leave(1300);
          }}
        >
          {away ? copy.open : copy.close}
        </button>
      </div>
    </>
  );
}
