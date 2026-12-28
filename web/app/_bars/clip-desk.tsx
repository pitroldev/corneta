"use client";

import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Download, MessagesSquare, Smartphone, Undo2 } from "lucide-react";
import { BARS, type BarId } from "./bars";
import { clips, CUES } from "./clips";
import { onAir } from "./clock";
import { useCalm, useMedia, useSeen } from "./hooks";
import { Logo } from "./logo";
import { clamp } from "./math";
import { cover, drawCamera, shot } from "./picture";
import {
  BEST,
  cropHeight,
  LENGTH,
  MOMENTS,
  noise,
  type Crop,
  type Moment,
} from "./replay";
import { useScene, type Ink } from "./scene";
import { barStyle } from "./slots";

export interface ClipCopy {
  drag: string;
  /** Takes {n} messages. */
  chat: string;
  you: string;
  live: string;
  frame: string;
  camera: string;
  download: string;
  saving: string;
  messages: string;
  marks: string;
}

const WIDE = [1280, 720] as const;
const TALL = [720, 1280] as const;
/** Where the webcam sits over the game, clear of the fight. */
const CAMERA = { x: 1030, y: 36, w: 226, h: 170 };
const SMALLEST = 0.25;
const LARGEST = 0.5;
const SLICES = 132;
/** Bars that carry the vertical picture. */
const STANDING = new Set<BarId>(["tiktok", "instagram"]);
/** On a wide screen only these show a status: one for each shape of the picture. */
const LABELLED = new Set<BarId>(["tiktok", "instagram", "x"]);

const TYPES = [
  "video/mp4;codecs=avc1.640028",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm",
];

const nothing = () => () => {};
const canSave = () =>
  "MediaRecorder" in window &&
  "captureStream" in HTMLCanvasElement.prototype &&
  TYPES.some((type) => MediaRecorder.isTypeSupported(type));

/** The landscape picture: the game, with the webcam in a corner. */
function paintWide(ink: Ink) {
  const [w, h] = WIDE;
  cover(ink, shot("game"), { x: 0, y: 0, w, h });
  drawCamera(ink, CAMERA);
}

/** The same stream standing up: the webcam on top and the cropped picture below. */
function paintTall(ink: Ink, crop: Crop, share: number) {
  const [w, h] = TALL;
  const split = Math.round(h * share);
  const scale = w / crop.w / WIDE[0];
  ink.save();
  ink.beginPath();
  ink.rect(0, split, w, h - split);
  ink.clip();
  ink.translate(0, split);
  ink.scale(scale, scale);
  ink.translate(-crop.x * WIDE[0], -crop.y * WIDE[1]);
  paintWide(ink);
  ink.restore();
  drawCamera(ink, { x: 0, y: 0, w, h: split });
}

/** Records the clip off the canvas in real time and hands it over as a download. */
function record(
  canvas: HTMLCanvasElement,
  type: string,
  name: string,
  seconds: number,
  draw: (age: number) => void,
) {
  const recorder = new MediaRecorder(canvas.captureStream(30), {
    mimeType: type,
    videoBitsPerSecond: 6_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  recorder.onstop = () => {
    const url = URL.createObjectURL(new Blob(chunks, { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.${type.includes("mp4") ? "mp4" : "webm"}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  recorder.start();
  const begin = performance.now();
  const step = (time: number) => {
    const age = clamp((time - begin) / 1000, 0, seconds);
    draw(age);
    if (age < seconds) requestAnimationFrame(step);
    else recorder.stop();
  };
  requestAnimationFrame(step);
}

/** The same stream lying down and standing up, and the moments worth a clip. */
export function ClipDesk({
  copy,
  children,
}: {
  copy: ClipCopy;
  children: ReactNode;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [crop, setCrop] = useState<Crop>({ x: 0.27, y: 0.1, w: 0.42 });
  const [share, setShare] = useState(0.35);
  const [saving, setSaving] = useState(0);
  const calm = useCalm();
  const phone = useMedia("(width < 760px)");
  const saves = useSyncExternalStore(nothing, canSave, () => false);
  const loudness = useMemo(() => noise(SLICES), []);
  const height = cropHeight(crop, share);

  const needs = [moment ? `game.${moment.cue}` : "game", "caio"];
  useScene("both-wide", frame, { needs, size: WIDE, paint: paintWide });
  useScene("both-tall", frame, {
    needs,
    size: TALL,
    key: () => [crop.x, crop.y, share].join(),
    paint: (ink) => paintTall(ink, crop, share),
  });

  const pick = (next: Moment | null) => {
    touched.current = true;
    setMoment(next);
    if (next && !calm) void clips()?.film("game").rewind(next.cue);
  };

  // Shows once what a mark is good for, unless the visitor got there first.
  useSeen(
    strip,
    (here) => {
      if (here && !touched.current && !calm) pick(BEST);
    },
    "0px 0px -18% 0px",
  );

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    const screen = node.parentElement!.getBoundingClientRect();
    const from = { x: event.clientX, y: event.clientY, crop };
    touched.current = true;
    node.setPointerCapture(event.pointerId);
    const move = (next: globalThis.PointerEvent) =>
      setCrop({
        ...from.crop,
        x: clamp(
          from.crop.x + (next.clientX - from.x) / screen.width,
          0,
          1 - from.crop.w,
        ),
        y: clamp(
          from.crop.y + (next.clientY - from.y) / screen.height,
          0,
          1 - height,
        ),
      });
    const stop = () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", stop);
      node.removeEventListener("pointercancel", stop);
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", stop);
    node.addEventListener("pointercancel", stop);
  };

  const resize = (next: number) => {
    setShare(next);
    setCrop((old) => ({
      ...old,
      y: clamp(old.y, 0, 1 - cropHeight(old, next)),
    }));
  };

  const save = async () => {
    const clip = moment ?? BEST;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = TALL;
    const ink = canvas.getContext("2d");
    const type = TYPES.find((option) => MediaRecorder.isTypeSupported(option));
    const films = clips();
    if (!ink || !type || !films || saving) return;
    setSaving(0.01);
    setMoment(clip);
    touched.current = true;
    const letGo = films.want([`game.${clip.cue}`, "caio"], true);
    await films.film("game").rewind(clip.cue);
    const { from, to } = CUES[clip.cue];
    const seconds = to - from;
    paintTall(ink, crop, share);
    record(
      canvas,
      type,
      `corneta-${onAir(clip.at).replaceAll(":", "-")}`,
      seconds,
      (age) => {
        paintTall(ink, crop, share);
        setSaving(age < seconds ? Math.max(0.01, age / seconds) : 0);
        if (age >= seconds) letGo();
      },
    );
  };

  const pill = moment ? "replay" : "live";
  return (
    <div className="b-both">
      <div
        className="b-both-row"
        data-dock="both"
        data-face="live"
        data-pic="both-wide"
        data-cap=""
        data-stay="0.24"
      >
        <div ref={frame} data-frame="" className="b-both-wide">
          <div
            className="b-crop"
            title={copy.drag}
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.w * 100}%`,
              height: `${height * 100}%`,
            }}
            onPointerDown={drag}
          >
            <i>
              <Logo id="tiktok" />
              <Logo id="instagram" />
            </i>
          </div>
        </div>
        {BARS.map((bar, i) => (
          <i
            key={bar.id}
            data-bar={bar.id}
            data-pic={STANDING.has(bar.id) ? "both-tall" : undefined}
            data-own-frame={STANDING.has(bar.id) ? "" : undefined}
            data-pill={phone || LABELLED.has(bar.id) ? pill : undefined}
            style={barStyle(bar, i)}
          />
        ))}
      </div>
      <div className="b-clip">
        <div className="b-clip-copy">{children}</div>
        <div className="b-clip-desk">
          <div ref={strip} className="b-noise">
            <div role="img" aria-label={copy.messages}>
              {loudness.map((loud, i) => {
                const second = ((i + 0.5) / SLICES) * LENGTH;
                return (
                  <i
                    key={i}
                    data-near={
                      (moment && Math.abs(second - moment.at) < 160) ||
                      undefined
                    }
                    style={{ height: `${(loud * 100).toFixed(1)}%` }}
                  />
                );
              })}
            </div>
            {moment && (
              <span
                className="b-cursor"
                style={{ left: `${(moment.at / LENGTH) * 100}%` }}
              />
            )}
            <ul role="list" aria-label={copy.marks}>
              {MOMENTS.map((entry) => (
                <li
                  key={entry.id}
                  style={{ "--at": entry.at / LENGTH } as CSSProperties}
                >
                  <button
                    type="button"
                    aria-pressed={entry.id === moment?.id}
                    aria-label={`${onAir(entry.at)}. ${
                      entry.burst
                        ? copy.chat.replace("{n}", String(entry.burst))
                        : copy.you
                    }`}
                    onClick={() => pick(entry)}
                  >
                    {entry.burst ? <MessagesSquare /> : <Smartphone />}
                    {onAir(entry.at)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p role="status">
            {moment
              ? moment.burst
                ? copy.chat.replace("{n}", String(moment.burst))
                : copy.you
              : copy.drag}
          </p>
          <div className="b-clip-keys">
            <label>
              {copy.frame}
              <input
                type="range"
                min={0}
                max={Math.round((1 - crop.w) * 100)}
                value={Math.round(crop.x * 100)}
                onChange={(event) =>
                  setCrop({ ...crop, x: Number(event.target.value) / 100 })
                }
              />
            </label>
            <label>
              {copy.camera}
              <input
                type="range"
                min={SMALLEST * 100}
                max={LARGEST * 100}
                value={Math.round(share * 100)}
                onChange={(event) => resize(Number(event.target.value) / 100)}
              />
            </label>
            {/* Out of use, the buttons still hold their place, or the page below would jump. */}
            <button
              type="button"
              className="b-save"
              data-off={!saves || undefined}
              aria-disabled={!!saving || undefined}
              style={{ "--done": saving } as CSSProperties}
              onClick={() => void save()}
            >
              <Download aria-hidden="true" />
              {saving ? copy.saving : copy.download}
            </button>
            <button
              type="button"
              className="b-live-again"
              data-off={!moment || !!saving || undefined}
              onClick={() => pick(null)}
            >
              <Undo2 aria-hidden="true" />
              {copy.live}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
