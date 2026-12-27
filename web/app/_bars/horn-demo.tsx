"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { BARS } from "./bars";
import { useSeen } from "./hooks";
import { Horn } from "./horn";
import { barStyle, spelling } from "./slots";

/** The shortest a note can be, so a quick tap still sounds. */
const TAP = 260;

const { wall, each } = spelling("C|o|r|n|e|t|a");

/** The name of the app, one letter per bar, played like a horn. */
export function HornDemo({ copy }: { copy: { keys: string; play: string } }) {
  const root = useRef<HTMLDivElement>(null);
  const horn = useRef<Horn>(null);
  const playing = useRef(
    new Map<number, { stop: () => void; since: number }>(),
  );
  const [down, setDown] = useState<readonly number[]>([]);
  const [seen, setSeen] = useState(false);

  const blow = (note: number) => {
    if (playing.current.has(note)) return;
    horn.current ??= new Horn();
    playing.current.set(note, {
      stop: horn.current.blow(note),
      since: performance.now(),
    });
    setDown((now) => [...now, note]);
  };

  const hush = useCallback((note: number) => {
    const sound = playing.current.get(note);
    if (!sound) return;
    const left = Math.max(0, TAP - (performance.now() - sound.since));
    setTimeout(() => {
      if (playing.current.get(note) !== sound) return;
      playing.current.delete(note);
      sound.stop();
      setDown((now) => now.filter((other) => other !== note));
    }, left);
  }, []);

  useSeen(root, setSeen, "-20% 0px");

  const key = useEffectEvent((event: KeyboardEvent) => {
    const note = Number(event.key) - 1;
    if (!(note >= 0 && note < BARS.length) || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea")
    )
      return;
    if (event.type === "keydown") blow(note);
    else hush(note);
  });

  useEffect(() => {
    if (!seen) return;
    const listen = (event: KeyboardEvent) => key(event);
    addEventListener("keydown", listen);
    addEventListener("keyup", listen);
    return () => {
      removeEventListener("keydown", listen);
      removeEventListener("keyup", listen);
    };
  }, [seen]);

  useEffect(() => {
    const sounds = playing.current;
    return () => {
      sounds.forEach(({ stop }) => stop());
      sounds.clear();
      horn.current?.close();
      horn.current = null;
    };
  }, []);

  return (
    <div
      ref={root}
      role="group"
      aria-label={copy.keys}
      data-dock="horn"
      data-face="word"
      data-cap=""
      className="b-wall b-word b-horn"
      style={wall}
    >
      {BARS.map((bar, i) => (
        <button
          key={bar.id}
          type="button"
          {...each(bar, i)}
          data-bar={bar.id}
          data-down={down.includes(i) || undefined}
          aria-label={copy.play.replace("{n}", String(i + 1))}
          style={{ ...barStyle(bar, i), ...each(bar, i).style }}
          onPointerDown={(event) => {
            if (event.button) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            blow(i);
          }}
          onPointerUp={() => hush(i)}
          onPointerCancel={() => hush(i)}
          onKeyDown={(event) => {
            if ((event.key === "Enter" || event.key === " ") && !event.repeat)
              blow(i);
          }}
          onKeyUp={() => hush(i)}
          onBlur={() => hush(i)}
          onClick={(event) => {
            // Assistive tech clicks without pressing first.
            if (event.detail) return;
            blow(i);
            hush(i);
          }}
        />
      ))}
    </div>
  );
}
