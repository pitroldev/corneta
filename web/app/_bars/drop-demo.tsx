"use client";

import { useEffect, useRef, useState } from "react";
import { BARS, type BarId } from "./bars";
import { useCalm, useSeen } from "./hooks";
import { barStyle } from "./slots";

export interface DropCopy {
  names: Record<BarId, string>;
  hint: string;
  kill: string;
  gone: string;
  back: string;
}

/** A dropped platform finds its way back in this long. */
const BACK = 4200;
/** What falls while the visitor only watches. */
const SCRIPT: readonly BarId[] = [
  "youtube",
  "tiktok",
  "facebook",
  "kick",
  "twitch",
];
const FIRST = 900;
const NEXT = 6800;

/** The stream cut across seven platforms: knock one down and only its slice goes. */
export function DropDemo({ copy }: { copy: DropCopy }) {
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef(new Map<BarId, ReturnType<typeof setTimeout>>());
  const show = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [down, setDown] = useState<Partial<Record<BarId, boolean>>>({});
  const [news, setNews] = useState("");
  const calm = useCalm();

  const drop = (id: BarId) => {
    if (timers.current.has(id)) return;
    setDown((now) => ({ ...now, [id]: true }));
    setNews(copy.gone.replace("{name}", copy.names[id]));
    timers.current.set(
      id,
      setTimeout(() => {
        timers.current.delete(id);
        setDown((now) => ({ ...now, [id]: false }));
        setNews(copy.back);
      }, BACK),
    );
  };

  const play = (step: number) => {
    show.current = setTimeout(
      () => {
        drop(SCRIPT[step % SCRIPT.length]);
        play(step + 1);
      },
      step ? NEXT : FIRST,
    );
  };

  useSeen(root, (seen) => {
    clearTimeout(show.current);
    if (seen && !calm) play(0);
  });

  useEffect(() => {
    const running = timers.current;
    return () => {
      clearTimeout(show.current);
      running.forEach(clearTimeout);
      running.clear();
    };
  }, []);

  return (
    <div
      ref={root}
      data-dock="drop"
      data-face="live"
      data-pic="nina.sitting"
      data-cap=""
      data-pill="live"
      data-carry=""
      className="b-wall b-drop-wall"
      role="group"
      aria-label={copy.hint}
    >
      <div data-frame="" />
      {BARS.map((bar, i) => (
        <button
          key={bar.id}
          type="button"
          data-bar={bar.id}
          data-dim={down[bar.id] ? "" : undefined}
          data-pill={down[bar.id] ? "down" : undefined}
          aria-label={copy.kill.replace("{name}", copy.names[bar.id])}
          style={barStyle(bar, i)}
          onClick={() => {
            clearTimeout(show.current);
            drop(bar.id);
          }}
        />
      ))}
      <p role="status" className="sr-only">
        {news}
      </p>
    </div>
  );
}
