"use client";

import { useRef, useState, type CSSProperties } from "react";
import { BAR_IDS, BARS, type BarId } from "./bars";
import { useCalm, useSeen } from "./hooks";
import { Logo } from "./logo";
import { clamp, lerp, smooth } from "./math";
import { barStyle } from "./slots";
import { fits, shelve, uploads } from "./upload";

export interface ShelfCopy {
  names: Record<BarId, string>;
  experimental: string;
  menu: string;
  unit: string;
  upload: string;
  total: string;
  ok: string;
  tight: string;
  short: string;
  none: string;
}

const EXPERIMENTAL = new Set<BarId>(["tiktok", "instagram", "x"]);
const MIN = 5;
const MAX = 30;

/** Upload along the opening demonstration, by second: all fit, two fall off, all fit again. */
const TOUR = [
  [0, MAX],
  [1.4, 17],
  [3, 17],
  [4.2, 27],
] as const;

function toured(age: number) {
  const next = TOUR.findIndex(([at]) => at > age);
  if (next < 0) return TOUR.at(-1)![1];
  const [[from, a], [to, b]] = [TOUR[next - 1], TOUR[next]];
  return Math.round(lerp(a, b, smooth(clamp((age - from) / (to - from)))));
}

/** Every platform is a book as wide as its share of the upload, and the bookend is the visitor's internet. */
export function Shelf({ copy, locale }: { copy: ShelfCopy; locale: string }) {
  const [on, setOn] = useState<readonly BarId[]>(BAR_IDS);
  const [upload, setUpload] = useState<number>(MAX);
  /** Whether the visitor took over, which is when changes are worth announcing. */
  const [own, setOwn] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const tour = useRef<number | null>(null);
  const calm = useCalm();
  const chosen = BAR_IDS.filter((id) => on.includes(id));
  const cost = uploads(chosen);
  const total = [...cost.values()].reduce((sum, mbps) => sum + mbps, 0);
  const verdict = chosen.length ? fits(total, upload) : "none";
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const gap = number.format(Math.max(0.1, Math.abs(upload - total)));

  const places = shelve(BAR_IDS, chosen, upload);

  useSeen(
    board,
    (here) => {
      if (!here || calm || tour.current !== null) return;
      const begin = performance.now();
      const step = (time: number) => {
        const age = Math.max(0, time - begin) / 1000;
        setUpload(toured(age));
        tour.current = age < TOUR.at(-1)![0] ? requestAnimationFrame(step) : 0;
      };
      tour.current = requestAnimationFrame(step);
    },
    "0px 0px -30% 0px",
  );

  const takeOver = () => {
    cancelAnimationFrame(tour.current ?? 0);
    tour.current = 0;
    setOwn(true);
  };

  return (
    <div className="b-shelf" data-fit={verdict}>
      <div
        ref={board}
        className="b-shelf-board"
        data-dock="shelf"
        data-face="flat"
        data-cap=""
        data-way="mark"
        role="group"
        aria-label={copy.menu}
        style={{ "--upload": upload, "--max": MAX } as CSSProperties}
      >
        {BARS.map((bar, i) => {
          const { at, mbps, state } = places.get(bar.id)!;
          return (
            <button
              key={bar.id}
              type="button"
              data-bar={bar.id}
              data-state={state}
              data-dim={state === "in" ? undefined : ""}
              data-tilt={state === "spill" ? "-7" : "0"}
              aria-pressed={state !== "off"}
              aria-label={[
                copy.names[bar.id],
                mbps && `${number.format(mbps)} ${copy.unit}`,
                EXPERIMENTAL.has(bar.id) && copy.experimental,
              ]
                .filter(Boolean)
                .join(", ")}
              style={
                {
                  ...barStyle(bar, i),
                  "--at": at,
                  "--w": mbps,
                } as CSSProperties
              }
              onClick={() => {
                takeOver();
                setOn(
                  on.includes(bar.id)
                    ? on.filter((id) => id !== bar.id)
                    : [...on, bar.id],
                );
              }}
            >
              <span className="b-cap">
                <Logo id={bar.id} />
                <b>{copy.names[bar.id]}</b>
              </span>
              {!!mbps && <em>{number.format(mbps)}</em>}
            </button>
          );
        })}
        <label className="b-bookend">
          <span>
            <span>
              {copy.upload}{" "}
              <b>
                {upload}
                {upload === MAX && "+"} {copy.unit}
              </b>
            </span>
          </span>
          <input
            type="range"
            min={MIN}
            max={MAX}
            value={upload}
            aria-valuetext={`${upload} ${copy.unit}`}
            style={{ "--from": MIN } as CSSProperties}
            onChange={(event) => {
              takeOver();
              setUpload(Number(event.target.value));
            }}
          />
        </label>
      </div>
      <p role="status" aria-live={own ? undefined : "off"}>
        {verdict === "none" ? (
          copy.none
        ) : (
          <>
            <span>
              {copy.total}{" "}
              <b>
                {number.format(total)} {copy.unit}.
              </b>
            </span>{" "}
            {copy[verdict].replace("{n}", gap)}
          </>
        )}
      </p>
    </div>
  );
}
