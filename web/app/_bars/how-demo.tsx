"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Pause, Play, Radio, Square } from "lucide-react";
import { BAR_IDS, BARS, type BarId } from "./bars";
import { onAir } from "./clock";
import { useCalm, useSeen } from "./hooks";
import { Logo } from "./logo";
import { drawPause, type PauseWords } from "./pause";
import { useScene } from "./scene";
import { barStyle } from "./slots";
import { uploads } from "./upload";

type Air = "off" | "wait" | "on" | "paused";

export interface HowCopy {
  names: Record<BarId, string>;
  window: string;
  off: string;
  on: string;
  idle: string;
  wait: string;
  paused: string;
  brb: string;
  route: string;
  pause: string;
  resume: string;
  ready: string;
  platforms: string;
  count: string;
  go: string;
  brbNow: string;
  brbBack: string;
  cut: string;
  unit: string;
  screen: PauseWords;
}

const UPRIGHT = new Set<BarId>(["tiktok", "instagram"]);
const all = (air: Air) =>
  Object.fromEntries(BAR_IDS.map((id) => [id, air])) as Record<BarId, Air>;

/** Between one platform and the next, and from connecting to on air. */
const GAP = 110;
const JOIN = 640;
/** How long the button waits for the visitor before pressing itself. */
const IMPATIENCE = 1500;

/** The app's live screen: every row shoots its platform's bar out of the window. */
export function HowDemo({ copy, locale }: { copy: HowCopy; locale: string }) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const touched = useRef(false);
  const [air, setAir] = useState(() => all("off"));
  const [live, setLive] = useState(false);
  const [brb, setBrb] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const calm = useCalm();
  const count = BAR_IDS.filter((id) => air[id] === "on").length;
  const cost = uploads(BAR_IDS);
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const later = (ms: number, run: () => void) =>
    timers.current.push(setTimeout(run, ms));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const put = (id: BarId, next: Air) =>
    setAir((now) => ({ ...now, [id]: next }));

  const join = (id: BarId, wait: number) => {
    later(wait, () => put(id, "wait"));
    later(wait + JOIN, () => put(id, "on"));
  };

  const go = () => {
    clear();
    setLive(true);
    setBrb(false);
    setSeconds(0);
    BAR_IDS.forEach((id, i) => join(id, i * GAP));
  };

  const cut = () => {
    clear();
    setLive(false);
    setBrb(false);
    setAir(all("off"));
  };

  const toggle = (id: BarId) => {
    if (air[id] === "paused") join(id, 0);
    else put(id, "paused");
  };

  useSeen(
    root,
    (seen) => {
      if (!seen || touched.current || live) return;
      later(calm ? 0 : IMPATIENCE, () => {
        if (!touched.current) go();
      });
    },
    "-38% 0px",
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setSeconds((now) => now + 1), 1000);
    return () => clearInterval(timer);
  }, [live]);

  useScene("how-pause", frame, {
    paint: (ink, stage) => drawPause(ink, stage, copy.screen),
  });

  const state: Record<Air, string> = {
    off: copy.idle,
    wait: copy.wait,
    on: brb ? copy.brb : copy.on,
    paused: copy.paused,
  };

  return (
    <div
      ref={root}
      className="b-app"
      data-live={live || undefined}
      onPointerDownCapture={() => (touched.current = true)}
      onKeyDownCapture={() => (touched.current = true)}
    >
      <div className="b-app-back" aria-hidden="true">
        {BARS.map(({ id }) => (
          <i key={id} />
        ))}
      </div>
      <div
        data-dock="how"
        data-way="row"
        data-pic={brb ? "how-pause" : "caio"}
        className="b-app-dock"
      >
        <div ref={frame} data-frame="" />
        <div data-view="" className="b-lanes" />
        {BARS.map((bar, i) => {
          const now = air[bar.id];
          return (
            <i
              key={bar.id}
              data-bar={bar.id}
              data-air={now}
              data-face={now === "on" ? "live" : "flat"}
              data-pill={
                now === "on"
                  ? brb
                    ? "brb"
                    : "live"
                  : now === "wait"
                    ? "wait"
                    : ""
              }
              style={barStyle(bar, i)}
            />
          );
        })}
      </div>
      <section className="b-app-face" aria-label={copy.window}>
        <header>
          <b>Corneta</b>
          <span data-on={live || undefined}>
            <i aria-hidden="true" />
            {live ? copy.on : copy.off}
            {live && <time>{onAir(seconds)}</time>}
          </span>
        </header>
        <ul role="list">
          {BARS.map(({ id, color, mark }) => (
            <li key={id} data-air={air[id]}>
              <span
                className="b-tile"
                style={{ "--c": color, "--m": mark } as CSSProperties}
              >
                <Logo id={id} />
              </span>
              <p>
                <b>{copy.names[id]}</b>
                <small>{UPRIGHT.has(id) ? "9:16" : copy.route}</small>
                <span>
                  <i aria-hidden="true" />
                  {state[air[id]]}
                </span>
              </p>
              <em aria-hidden="true">
                {air[id] === "on" &&
                  `${number.format(cost.get(id) ?? 0)} ${copy.unit}`}
              </em>
              <button
                type="button"
                disabled={!live}
                aria-label={`${air[id] === "paused" ? copy.resume : copy.pause}: ${copy.names[id]}`}
                onClick={() => toggle(id)}
              >
                {air[id] === "paused" ? <Play /> : <Pause />}
                <span>{air[id] === "paused" ? copy.resume : copy.pause}</span>
              </button>
            </li>
          ))}
        </ul>
        <footer>
          <p role="status">
            {live ? (
              <b>
                {copy.count
                  .replace("{n}", String(count))
                  .replace("{total}", String(BAR_IDS.length))}
              </b>
            ) : (
              <>
                <Check aria-hidden="true" />
                <b>{copy.ready}</b>
                <small>
                  {copy.platforms.replace("{n}", String(BAR_IDS.length))}
                </small>
              </>
            )}
          </p>
          {live ? (
            <>
              <button
                type="button"
                className="b-app-brb"
                aria-pressed={brb}
                onClick={() => setBrb(!brb)}
              >
                {brb ? <Play /> : <Pause />}
                {brb ? copy.brbBack : copy.brbNow}
              </button>
              <button type="button" className="b-app-cut" onClick={cut}>
                <Square />
                {copy.cut}
              </button>
            </>
          ) : (
            <button type="button" className="b-app-go" onClick={go}>
              <Radio />
              {copy.go}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
