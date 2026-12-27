"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Clapperboard,
  MapPin,
  MessageSquareText,
  Mic,
  MicOff,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  Skull,
  Square,
} from "lucide-react";
import { barOf, BARS, type BarId } from "./bars";
import { clips } from "./clips";
import { onAir } from "./clock";
import { CHAT_IDS, type ChatId } from "./crowd";
import { useCalm, useSeen } from "./hooks";
import { Logo } from "./logo";
import { clamp } from "./math";
import { drawPause, type PauseWords } from "./pause";
import { cover, drawCounter, JUMP, shot } from "./picture";
import { useScene, type Ink, type Stage } from "./scene";
import { barStyle } from "./slots";

type KeyId = "mark" | "brb" | "mic" | "scene" | "note" | "end";
type Press = KeyId | "more" | "less";

export interface DeckCopy {
  names: Record<BarId, string>;
  screen: PauseWords;
  onAir: string;
  offAir: string;
  steady: string;
  keys: Record<KeyId, string>;
  mark: string;
  marked: string;
  brbOff: string;
  brbOn: string;
  micOpen: string;
  micMuted: string;
  deaths: string;
  more: string;
  less: string;
  sceneGame: string;
  sceneTalk: string;
  note: string;
  noteText: string;
  noteSent: string;
  end: string;
  again: string;
  againText: string;
}

/** What the keys do for people who only watch, and how long each one waits. */
const SCRIPT: readonly (readonly [Press, number])[] = [
  ["brb", 2],
  ["brb", 2.8],
  ["scene", 2.2],
  // The fight starts over when the scene comes in, and by now the hero is on the floor.
  ["more", 2.4],
  ["mark", 1.6],
  ["scene", 2.6],
  ["mic", 2.2],
  ["mic", 2],
  ["note", 2.2],
];

const HOLD_MS = 1500;
/** The pretend stream was already on for a while when the visitor arrived. */
const HEAD_START = 2520;
const DEATHS = 47;

/** How high each bar reaches while the streamer talks, and where it stays with no motion. */
const REACH = [0.3, 0.38, 0.5, 1, 0.96, 0.78, 0.56];
/** The least a talking bar shows and how much the voice adds, as parts of the wall. */
const LOW = 0.43;
const SPAN = 0.29;
const PAUSED = 0.54;
const MUTED = 0.1;

/** A pretend voice: phrases, with syllables inside, spread unevenly over the bars. */
function voice(t: number, i: number) {
  const phrase = clamp(
    0.62 + 0.7 * Math.sin(t * 1.15) + 0.4 * Math.sin(t * 2.6 + 1),
  );
  const syllable = 0.5 + 0.5 * Math.sin(t * 12 + 2 * Math.sin(t * 3.1));
  const band = 0.62 + 0.38 * Math.sin(t * (6.4 + i * 1.3) + i * 2.1);
  return phrase * (0.34 + 0.66 * syllable) * band * REACH[i];
}

/** A phone that runs the stream: every key changes the bars behind it. */
export function DeckDemo({
  copy,
  children,
}: {
  copy: DeckCopy;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLElement>(null);
  const touched = useRef(false);
  const seconds = useRef(HEAD_START);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState(true);
  const [brb, setBrb] = useState(false);
  const [muted, setMuted] = useState(false);
  const [game, setGame] = useState(false);
  const [holding, setHolding] = useState(false);
  const [pressed, setPressed] = useState<Press | null>(null);
  const [deaths, setDeaths] = useState(DEATHS);
  const changed = useRef(-JUMP);
  const [marks, setMarks] = useState<readonly number[]>([]);
  const [said, setSaid] = useState(0);
  const calm = useCalm();

  const age = () => (calm ? JUMP : performance.now() - changed.current);
  const counter = (ink: Ink, { h }: Stage) => {
    const size = clamp(h * 0.12, 38, 92);
    const edge = size * 0.24;
    drawCounter(
      ink,
      { x: edge, y: h - edge - size, h: size },
      copy.deaths,
      deaths,
      age(),
    );
  };
  const key = () => `${deaths}|${Math.min(age(), JUMP)}`;
  useScene("deck-talk", frame, {
    needs: ["caio"],
    key,
    paint(ink, stage) {
      const picture = shot("caio");
      const h = Math.max(stage.h * 1.25, stage.w * 0.58);
      const w = (h * 16) / 9;
      // The face stays where even a low bar shows it.
      const x = Math.max(stage.w - w, stage.w * 0.5 - w * 0.575);
      const y = stage.h * 0.66 - h * 0.3;
      if (picture) {
        ink.drawImage(picture, x, y, w, h);
        // Bars on their way here are higher than the picture: its reflection goes on from the top.
        ink.save();
        ink.scale(1, -1);
        ink.drawImage(picture, x, -y, w, h);
        ink.restore();
      }
      counter(ink, stage);
    },
  });
  useScene("deck-game", frame, {
    needs: ["game.fall"],
    key,
    paint(ink, stage) {
      const { w, h } = stage;
      cover(ink, shot("game"), { x: 0, y: 0, w, h }, [0.5, 1]);
      counter(ink, stage);
    },
  });
  useScene("deck-pause", frame, {
    paint: (ink, stage) => drawPause(ink, stage, copy.screen),
  });

  const run = (key: Press) => {
    if (!live) {
      if (key === "end") {
        seconds.current = 0;
        setLive(true);
      }
      return;
    }
    if (key === "mark")
      setMarks((now) => [...now, Math.floor(seconds.current)].slice(-3));
    if (key === "brb") setBrb(!brb);
    if (key === "mic") setMuted(!muted);
    if (key === "scene") {
      setGame(!game);
      if (!game && !calm) void clips()?.film("game").rewind("fall");
    }
    if (key === "more" || key === "less") {
      changed.current = performance.now();
      setDeaths((now) => Math.max(0, now + (key === "more" ? 1 : -1)));
    }
    if (key === "note") setSaid((now) => now + 1);
  };

  const press = (key: Press) => {
    setPressed(key);
    run(key);
  };
  const demo = useEffectEvent((key: Press) => {
    if (live) press(key);
  });

  useEffect(() => {
    if (!pressed) return;
    const timeout = setTimeout(() => setPressed(null), 190);
    return () => clearTimeout(timeout);
  }, [pressed]);

  useEffect(() => {
    if (!said) return;
    const timeout = setTimeout(() => setSaid(0), 3200);
    return () => clearTimeout(timeout);
  }, [said]);

  const release = useCallback(() => {
    clearTimeout(holdTimer.current);
    holdTimer.current = undefined;
    setHolding(false);
  }, []);

  const hold = () => {
    if (!live) {
      press("end");
      return;
    }
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      release();
      setLive(false);
      setBrb(false);
      setMuted(false);
      setGame(false);
      setMarks([]);
    }, HOLD_MS);
  };

  useSeen(root, setSeen, "-30% 0px");

  useEffect(() => release, [release]);

  // Watching is enough to see every key at work; touching the phone takes over.
  useEffect(() => {
    if (!seen || calm) return;
    let next = 0;
    let wait: ReturnType<typeof setTimeout>;
    const plan = () => {
      const [key, pause] = SCRIPT[next % SCRIPT.length];
      wait = setTimeout(() => {
        if (touched.current) return;
        demo(key);
        next++;
        plan();
      }, pause * 1000);
    };
    if (!touched.current) plan();
    return () => clearTimeout(wait);
  }, [seen, calm]);

  useEffect(() => {
    if (!seen || !live) return;
    const tick = setInterval(() => {
      seconds.current++;
      if (timer.current) timer.current.textContent = onAir(seconds.current);
    }, 1000);
    return () => clearInterval(tick);
  }, [seen, live]);

  const quiet = brb || muted || !live;
  useEffect(() => {
    const slots = [
      ...wall.current!.querySelectorAll<HTMLElement>("[data-bar]"),
    ];
    const still = !live ? 0 : brb ? PAUSED : muted ? MUTED : null;
    const put = (slot: HTMLElement, height: number) =>
      slot.style.setProperty("--h", height.toFixed(4));
    if (calm || !seen) {
      slots.forEach((slot, i) =>
        put(slot, still ?? LOW + SPAN * REACH[i] * 0.78),
      );
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      slots.forEach((slot, i) => {
        const height = Number(slot.style.getPropertyValue("--h")) || 0;
        const next = still ?? LOW + SPAN * voice(now / 1000, i);
        const speed = quiet ? 11 : next > height ? 20 : 9;
        put(slot, height + (next - height) * (1 - Math.exp(-dt * speed)));
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, calm, live, brb, muted, quiet]);

  const detail: Record<KeyId, string> = {
    mark: marks.length ? `${copy.marked}: ${onAir(marks.at(-1)!)}` : copy.mark,
    brb: brb ? copy.brbOn : copy.brbOff,
    mic: muted ? copy.micMuted : copy.micOpen,
    scene: game ? copy.sceneGame : copy.sceneTalk,
    note: said ? copy.noteSent : copy.note,
    end: live ? copy.end : copy.againText,
  };
  const icon: Record<KeyId, ReactNode> = {
    mark: <MapPin />,
    brb: brb ? <Play /> : <Pause />,
    mic: muted ? <MicOff /> : <Mic />,
    scene: <Clapperboard />,
    note: <MessageSquareText />,
    end: live ? <Square /> : <Radio />,
  };

  const looks = (key: KeyId) => ({
    "data-key": key,
    "data-press": pressed === key || undefined,
    "aria-disabled": (!live && key !== "end") || undefined,
  });
  const face = (key: KeyId) => (
    <>
      {icon[key]}
      <strong>{key === "end" && !live ? copy.again : copy.keys[key]}</strong>
      <span>{detail[key]}</span>
    </>
  );
  const plain = (key: Exclude<KeyId, "end">) => (
    <button
      type="button"
      {...looks(key)}
      aria-pressed={key === "brb" ? brb : key === "mic" ? muted : undefined}
      onClick={() => press(key)}
    >
      {face(key)}
    </button>
  );
  const step = (key: "less" | "more") => (
    <button
      type="button"
      data-press={pressed === key || undefined}
      aria-label={copy[key]}
      aria-disabled={!live || undefined}
      onClick={() => press(key)}
    >
      {key === "more" ? <Plus /> : <Minus />}
    </button>
  );

  return (
    <div
      ref={root}
      className="b-deck-stage"
      onPointerDownCapture={() => (touched.current = true)}
      onKeyDownCapture={() => (touched.current = true)}
    >
      <div
        ref={wall}
        className="b-deck-wall"
        data-dock="deck"
        data-state={live ? (brb ? "brb" : "live") : "off"}
        data-face="live"
        data-pic={brb ? "deck-pause" : game ? "deck-game" : "deck-talk"}
        data-pill={!live ? "" : muted ? "muted" : "live"}
        data-cap=""
      >
        <div ref={frame} data-frame="" />
        <div data-view="" />
        {BARS.map((bar, i) => (
          <i key={bar.id} data-bar={bar.id} style={barStyle(bar, i)}>
            {!!said && live && CHAT_IDS.includes(bar.id as ChatId) && (
              <em key={said}>{copy.noteText}</em>
            )}
          </i>
        ))}
      </div>
      <div className="b-deck-copy">{children}</div>
      <div className="b-phone">
        <div className="b-phone-top">
          <p data-off={!live || undefined}>
            <i aria-hidden="true" />
            {live ? copy.onAir : copy.offAir}
            <b ref={timer}>{onAir(HEAD_START)}</b>
          </p>
          <ul role="list">
            {CHAT_IDS.map((id) => (
              <li key={id} style={{ "--c": barOf(id).color } as CSSProperties}>
                <Logo id={id} />
                <b>{copy.names[id]}</b>
                <small>{live ? copy.steady : "–"}</small>
              </li>
            ))}
          </ul>
        </div>
        <div className="b-keys">
          {plain("mark")}
          {plain("brb")}
          <div className="b-count" role="group" aria-label={copy.deaths}>
            <p>
              <Skull aria-hidden="true" />
              <strong>{copy.deaths}</strong>
              <b>{deaths}</b>
            </p>
            {step("less")}
            {step("more")}
          </div>
          {plain("scene")}
          {plain("mic")}
          {plain("note")}
          <button
            type="button"
            {...looks("end")}
            data-holding={holding || undefined}
            onPointerDown={(event) => {
              if (!event.button) hold();
            }}
            onPointerUp={release}
            onPointerLeave={release}
            onPointerCancel={release}
            onBlur={release}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              if (!event.repeat) hold();
            }}
            onKeyUp={release}
          >
            {face("end")}
          </button>
        </div>
      </div>
      <p role="status" className="sr-only">
        {said ? copy.noteSent : marks.length ? detail.mark : ""}
      </p>
    </div>
  );
}
