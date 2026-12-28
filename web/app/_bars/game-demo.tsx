"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { barOf } from "./bars";
import { clips } from "./clips";
import { Crowd, type ChatLine, type ChatScript } from "./crowd";
import { useCalm, useSeen } from "./hooks";
import { Logo } from "./logo";
import { cover, drawCamera, shot } from "./picture";
import { useScene, type Box, type Ink } from "./scene";
import { Slots } from "./slots";

type KeyId = "hide" | "corner";

export interface GameCopy {
  mine: string;
  live: string;
  hide: string;
  show: string;
  corner: string;
}

/** The app's own hotkeys, which also work here while the demonstration is on screen. */
const HOTKEYS: Record<KeyId, string> = { hide: "H", corner: "Y" };

/** Clockwise from the upper left, as the app goes round them. */
const CORNERS = ["top left", "top right", "bottom right", "bottom left"];
const KEEP = 5;

/** What the keys do for people who only watch, and how long each one waits. */
const SCRIPT: readonly (readonly [KeyId, number])[] = [
  ["corner", 4.2],
  ["corner", 3.4],
  ["hide", 3.4],
  ["hide", 1.8],
  ["corner", 3.4],
  ["corner", 3.4],
];

/** The same part of the game on both sides, so the chat is the only difference. */
const paintGame = (ink: Ink, box: Box) =>
  cover(ink, shot("game"), box, [0.47, 0.5]);

/** The streamer's screen with the chat over the game, beside the stream without it. */
export function GameDemo({
  copy,
  script,
  sample,
  children,
}: {
  copy: GameCopy;
  script: ChatScript;
  /** What the chat shows before it starts moving, and without JavaScript. */
  sample: readonly ChatLine[];
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const crowd = useRef<Crowd>(null);
  const touched = useRef(false);
  const [lines, setLines] = useState(sample);
  const [here, setHere] = useState(false);
  const [seen, setSeen] = useState(false);
  const [open, setOpen] = useState(true);
  const [corner, setCorner] = useState(0);
  const [pressed, setPressed] = useState<KeyId | null>(null);
  const calm = useCalm();

  useScene("game-live", frame, {
    needs: ["game.fight", "caio"],
    paint(ink, { w, h }) {
      paintGame(ink, { x: 0, y: 0, w, h });
      const side = Math.min(w * 0.3, h * 0.5);
      const edge = side * 0.08;
      drawCamera(ink, {
        x: w - side - edge,
        y: h - side * 0.75 - edge,
        w: side,
        h: side * 0.75,
      });
    },
  });

  const press = (key: KeyId) => {
    setPressed(key);
    if (key === "hide") setOpen((now) => !now);
    else setCorner((now) => (now + 1) % CORNERS.length);
  };
  const demo = useEffectEvent(press);

  useSeen(root, setHere, "0px");
  useSeen(root, setSeen, "-34% 0px");

  useEffect(() => {
    if (!pressed) return;
    const timeout = setTimeout(() => setPressed(null), 200);
    return () => clearTimeout(timeout);
  }, [pressed]);

  // The screen is an ordinary canvas: only the stream beside it is cut into bars.
  useEffect(() => {
    if (!here) return;
    const canvas = screen.current!;
    const ink = canvas.getContext("2d", { alpha: false })!;
    const letGo = clips()?.want(["game.fight"]);
    let raf = 0;
    let drawn = "";
    const paint = () => {
      raf = requestAnimationFrame(paint);
      const { clientWidth: w, clientHeight: h } = canvas;
      const stamp = clips()?.film("game").get()?.stamp;
      const now = [w, h, stamp].join();
      if (!stamp || now === drawn) return;
      drawn = now;
      const density = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * density);
      canvas.height = Math.round(h * density);
      ink.scale(density, density);
      paintGame(ink, { x: 0, y: 0, w, h });
    };
    raf = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(raf);
      letGo?.();
    };
  }, [here]);

  const speak = useEffectEvent(() => {
    crowd.current ??= new Crowd(script);
    const line = crowd.current.next();
    setLines((now) => [...now, line].slice(-KEEP));
  });

  useEffect(() => {
    if (!seen || calm) return;
    let talk: ReturnType<typeof setTimeout>;
    let act: ReturnType<typeof setTimeout>;
    const chatter = () => {
      talk = setTimeout(
        () => {
          speak();
          chatter();
        },
        1100 + Math.random() * 1000,
      );
    };
    const play = (step: number) => {
      const [key, wait] = SCRIPT[step % SCRIPT.length];
      act = setTimeout(() => {
        if (touched.current) return;
        demo(key);
        play(step + 1);
      }, wait * 1000);
    };
    chatter();
    if (!touched.current) play(0);
    return () => {
      clearTimeout(talk);
      clearTimeout(act);
    };
  }, [seen, calm]);

  const hotkey = useEffectEvent((event: KeyboardEvent) => {
    if (!event.ctrlKey || !event.altKey || event.repeat) return;
    const key = (Object.keys(HOTKEYS) as KeyId[]).find(
      (id) => event.code === `Key${HOTKEYS[id]}`,
    );
    if (!key) return;
    event.preventDefault();
    touched.current = true;
    press(key);
  });

  useEffect(() => {
    if (!seen) return;
    const listen = (event: KeyboardEvent) => hotkey(event);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, [seen]);

  const labels = { hide: open ? copy.hide : copy.show, corner: copy.corner };
  return (
    <div ref={root} className="b-over">
      <div className="b-over-screen">
        <canvas ref={screen} aria-hidden="true" />
        <h3>{copy.mine}</h3>
        <ul
          role="list"
          data-corner={CORNERS[corner]}
          data-off={!open || undefined}
        >
          {lines.map((line) => (
            <li key={line.id}>
              <span
                style={
                  {
                    "--c": barOf(line.platform).color,
                    "--m": barOf(line.platform).mark,
                  } as CSSProperties
                }
              >
                <Logo id={line.platform} />
              </span>
              <b style={{ color: line.color }}>{line.name}</b> {line.text}
            </li>
          ))}
        </ul>
      </div>
      <div
        className="b-wall b-over-wall"
        data-dock="over"
        data-face="live"
        data-pic="game-live"
        data-cap=""
      >
        <div ref={frame} data-frame="" />
        <Slots each={(_, i) => ({ "data-pill": i ? undefined : "live" })} />
        <h3 className="b-tall">{copy.live}</h3>
      </div>
      <div className="b-foot">
        {children}
        <div className="b-combos">
          {(["hide", "corner"] as const).map((key) => (
            <button
              key={key}
              type="button"
              data-press={pressed === key || undefined}
              onClick={() => {
                touched.current = true;
                press(key);
              }}
            >
              <kbd>Ctrl</kbd>
              <kbd>Alt</kbd>
              <kbd>{HOTKEYS[key]}</kbd>
              <span>{labels[key]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
