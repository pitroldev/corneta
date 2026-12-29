import type { ReactNode } from "react";

const HOT = "is-hot";
const CUT = "is-cut";

const row = (count: number, make: (i: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => make(i));

/** One small picture for each word a newcomer meets, drawn on a 48 by 48 square. */
const ICONS = {
  /** A picture built from the game and the camera. */
  obs: (
    <>
      <path d="M4 7h40v28H4zM19 38h10v4H19z" />
      <path className={HOT} d="M8 11h32v20H8z" />
      <path className={CUT} d="M27 13h11v8H27z" />
      <path d="M30 14h5v4h2v3H28v-3h2z" />
    </>
  ),
  /** How much goes through the pipe at once. */
  bitrate: (
    <>
      <path d="M3 9h42v4H3zM3 35h42v4H3z" />
      {row(12, (i) => (
        <rect
          key={i}
          className={HOT}
          x={5 + (i % 4) * 10 + (Math.floor(i / 4) % 2) * 3}
          y={16 + Math.floor(i / 4) * 6}
          width="5"
          height="4"
        />
      ))}
    </>
  ),
  /** Pictures one after the other. */
  fps: (
    <>
      <path d="M4 8h24v18H4z" />
      <path className={CUT} d="M11 13h28v22H11z" />
      <path d="M13 15h24v18H13z" />
      <path className={CUT} d="M20 20h28v22H20z" />
      <path className={HOT} d="M22 22h22v18H22z" />
    </>
  ),
  /** A picture made of many points. */
  resolution: (
    <>
      <path d="M3 8h42v32H3z" />
      <path className={CUT} d="M6 11h36v26H6z" />
      {row(20, (i) => (
        <rect
          key={i}
          className={i % 6 === 0 ? HOT : undefined}
          x={8.5 + (i % 5) * 6.6}
          y={13 + Math.floor(i / 5) * 6}
          width="4.6"
          height="4"
        />
      ))}
    </>
  ),
  /** Whole pictures among the ones that only carry what changed. */
  keyframe: (
    <>
      <path className={HOT} d="M3 8h9v32H3zM36 8h9v32h-9z" />
      <path d="M15 27h4v13h-4zM22 31h4v9h-4zM29 24h4v16h-4z" />
    </>
  ),
  /** Something big comes out small. */
  encoder: (
    <>
      <path d="M3 9h20v30H3z" />
      <path d="M26 22h5v-5l7 7-7 7v-5h-5z" />
      <path className={HOT} d="M38 19h7v10h-7z" />
    </>
  ),
  /** Out of the house. */
  upload: (
    <>
      <path className={HOT} d="M24 4l12 13h-7v14H19V17h-7z" />
      <path d="M5 28h6v10h26V28h6v16H5z" />
    </>
  ),
  key: (
    <>
      <path d="M4 14h20v20H4zM24 21h21v11h-6v-5h-4v5h-6v-5h-5z" />
      <path className={HOT} d="M10 20h8v8h-8z" />
    </>
  ),
  server: (
    <>
      <path d="M5 7h38v10H5zM5 19h38v10H5zM5 31h38v10H5z" />
      <path className={HOT} d="M34 10h5v4h-5zM34 22h5v4h-5zM34 34h5v4h-5z" />
    </>
  ),
  /** From one program to another. */
  rtmp: (
    <>
      <path d="M3 13h14v22H3zM31 13h14v22H31z" />
      <path className={HOT} d="M18 21h5v-5l7 8-7 8v-5h-5z" />
    </>
  ),
  /** On top of the game. */
  overlay: (
    <>
      <path d="M3 7h42v34H3z" />
      <path className={HOT} d="M7 23h20v14H7z" />
      <path className={CUT} d="M10 26h10v2H10zM10 30h14v2H10zM10 34h7v1h-7z" />
    </>
  ),
  /** The same video, tighter each time. */
  codec: (
    <>
      <path d="M4 9h40v8H4zM4 20h28v8H4z" />
      <path className={HOT} d="M4 31h19v8H4z" />
    </>
  ),
  /** Around again. */
  redo: (
    <>
      <path d="M7 12h24v6H13v18h22v-8h6v14H7z" />
      <path className={HOT} d="M31 4l12 11-12 11z" />
    </>
  ),
  /** One picture missing in the row. */
  lost: (
    <>
      <path d="M2 13h10v22H2zM14 13h10v22H14zM38 13h8v22h-8z" />
      <path
        className={HOT}
        d="M26 13h4v3h-1v3h-3zM32 13h4v6h-3v-3h-1zM26 29h3v3h1v3h-4zM33 29h3v6h-4v-3h1zM26 22h3v4h-3zM33 22h3v4h-3z"
      />
    </>
  ),
  /** One in, several out. */
  cloud: (
    <>
      <path d="M12 26a8 8 0 010-16h1a11 11 0 0121-1 9 9 0 012 17z" />
      <path
        className={HOT}
        d="M9 30h4v5h3l-5 7-5-7h3zM22 30h4v5h3l-5 7-5-7h3zM35 30h4v5h3l-5 7-5-7h3z"
      />
    </>
  ),
  multistream: (
    <>
      <path d="M3 17h14v14H3zM17 22h6V8h7v4h-3v10h3v4h-3v10h3v4h-7V26h-6z" />
      <path style={{ fill: "var(--twitch)" }} d="M33 4h12v12H33z" />
      <path style={{ fill: "var(--youtube)" }} d="M33 18h12v12H33z" />
      <path style={{ fill: "var(--kick)" }} d="M33 32h12v12H33z" />
    </>
  ),
  /** The phone standing beside the wide picture. */
  vertical: (
    <>
      <path d="M3 15h27v18H3z" />
      <path className={CUT} d="M24 3h22v42H24z" />
      <path className={HOT} d="M27 6h16v36H27z" />
      <path className={CUT} d="M32 37h6v2h-6z" />
    </>
  ),
  /** Always the same height. */
  cbr: (
    <>
      {row(6, (i) => (
        <path key={i} d={`M${4 + i * 7} 17h5v24h-5z`} />
      ))}
      <path className={HOT} d="M3 8h42v5H3z" />
    </>
  ),
  gpu: (
    <>
      <path d="M3 11h40v24H3zM43 9h3v30h-3zM9 35h18v5H9z" />
      <circle className={HOT} cx="14" cy="23" r="7" />
      <circle className={HOT} cx="32" cy="23" r="7" />
      <circle cx="14" cy="23" r="2.4" />
      <circle cx="32" cy="23" r="2.4" />
    </>
  ),
  cpu: (
    <>
      <path d="M10 10h28v28H10zM14 4h4v6h-4zM22 4h4v6h-4zM30 4h4v6h-4zM14 38h4v6h-4zM22 38h4v6h-4zM30 38h4v6h-4zM4 14h6v4H4zM4 22h6v4H4zM4 30h6v4H4zM38 14h6v4h-6zM38 22h6v4h-6zM38 30h6v4h-6z" />
      <path className={HOT} d="M17 17h14v14H17z" />
    </>
  ),
  /** Two screens put together beforehand: one with the person, one with the game. */
  scene: (
    <>
      <path d="M3 6h26v20H3z" />
      <path className={HOT} d="M12 9h8v7h-8zM8 18h16v8H8z" />
      <path className={CUT} d="M17 20h31v24H17z" />
      <path d="M19 22h26v20H19z" />
      <path className={CUT} d="M23 38l7-9 4 5 3-3 5 7z" />
    </>
  ),
  /** The list of pieces of a scene. */
  source: (
    <>
      <path className={HOT} d="M4 7h9v9H4z" />
      <path d="M17 9h27v5H17zM4 20h9v9H4zM17 22h20v5H17zM4 33h9v9H4zM17 35h24v5H17z" />
    </>
  ),
  /** A web page inside a window. */
  browser: (
    <>
      <path d="M3 6h42v36H3z" />
      <path className={CUT} d="M6 15h36v24H6z" />
      <path className={CUT} d="M7 9h3v3H7zM12 9h3v3h-3z" />
      <path className={HOT} d="M18 9h23v3H18zM9 19h13v16H9z" />
      <path d="M26 20h12v3H26zM26 26h9v3h-9zM26 32h12v3H26z" />
    </>
  ),
  /** A remote control, giving orders. */
  websocket: (
    <>
      <path d="M6 5h18v38H6z" />
      <path className={HOT} d="M11 10h8v7h-8zM31 13h4v22h-4zM38 8h4v32h-4z" />
      <path
        className={CUT}
        d="M10 22h4v4h-4zM16 22h4v4h-4zM10 29h4v4h-4zM16 29h4v4h-4z"
      />
    </>
  ),
  /** The recording that stays. */
  vod: (
    <>
      <path d="M3 6h42v28H3zM3 38h42v4H3z" />
      <path className={HOT} d="M19 12l13 8-13 8zM12 36h6v8h-6z" />
    </>
  ),
  loudness: (
    <>
      <path d="M3 18h9l12-10v32L12 30H3z" />
      <path className={HOT} d="M29 19h4v10h-4zM35 14h4v20h-4zM41 9h4v30h-4z" />
    </>
  ),
  /** A numbered door. */
  port: (
    <>
      <path d="M9 4h30v40H9z" />
      <path className={CUT} d="M14 9h20v35H14z" />
      <path className={HOT} d="M14 9l15 6v29l-15 0z" />
      <path className={CUT} d="M24 28h3v3h-3z" />
    </>
  ),
  url: (
    <>
      <path d="M2 13h44v22H2z" />
      <path className={CUT} d="M5 16h38v16H5z" />
      <path className={HOT} d="M8 19h6v10H8z" />
      <path d="M17 22h14v4H17zM34 19h3v10h-3z" />
    </>
  ),
  /** A piece taken out of the timeline. */
  clip: (
    <>
      <path d="M2 14h12v20H2zM34 14h12v20H34z" />
      <path className={HOT} d="M17 10h14v28H17z" />
      <path className={CUT} d="M21 18l8 6-8 6z" />
    </>
  ),
  /** The same thing twice. */
  copy: (
    <>
      <path d="M4 5h26v26H4z" />
      <path className={CUT} d="M15 14h31v31H15z" />
      <path className={HOT} d="M18 17h25v25H18z" />
    </>
  ),
  /** One crowd walking over to another. */
  raid: (
    <>
      <path d="M3 9h7v7H3zM12 9h7v7h-7zM3 20h7v7H3zM12 20h7v7h-7zM3 31h7v7H3zM12 31h7v7h-7z" />
      <path className={HOT} d="M22 20h9v-7l14 11-14 11v-7h-9z" />
    </>
  ),
  /** A star pinned to a name. */
  sub: (
    <>
      <path d="M3 8h42v32H3z" />
      <path
        className={HOT}
        d="M16 13l3 7 7 .6-5.300 4.700 1.600 7.200-6.300-3.900-6.300 3.900 1.600-7.200L6 20.600l7-.6z"
      />
      <path className={CUT} d="M29 17h12v4H29zM29 26h9v4h-9z" />
    </>
  ),
  /** A shield. */
  mod: (
    <>
      <path d="M6 5h36v20c0 9-8 15-18 19C14 40 6 34 6 25z" />
      <path className={HOT} d="M14 21h5l3 5 8-12h5L23 33h-2z" />
    </>
  ),
  /** A face in the middle of the words. */
  emote: (
    <>
      <path className={HOT} d="M9 5h30v30H9z" />
      <path d="M15 13h5v6h-5zM28 13h5v6h-5zM14 24h20v3l-4 4H18l-4-4zM3 39h12v4H3zM18 39h27v4H18z" />
    </>
  ),
  /** A label tied to something. */
  tag: (
    <>
      <path d="M4 5h21l19 19-20 20L4 24z" />
      <path className={HOT} d="M22 15l12 9-11 11-9-10z" />
      <path className={CUT} d="M9 10h6v6H9z" />
    </>
  ),
  /** The game it belongs to. */
  category: (
    <>
      <path d="M3 12h42v26H33l-4-7H19l-4 7H3z" />
      <path
        className={HOT}
        d="M12 16h4v4h4v4h-4v4h-4v-4H8v-4h4zM30 17h5v5h-5zM36 23h5v5h-5z"
      />
    </>
  ),
  /** The picture above the name of a video. */
  cover: (
    <>
      <path d="M3 4h42v28H3zM3 36h42v3H3zM3 42h27v3H3z" />
      <path className={HOT} d="M7 8h34v20H7z" />
      <path d="M20 12l11 6-11 6z" />
    </>
  ),
  /** Something of value inside a message. */
  bits: (
    <>
      <path d="M3 4h42v30H25l-9 10V34H3z" />
      <path className={HOT} d="M24 8l9 8-9 14-9-14z" />
    </>
  ),
  /** A diary. */
  log: (
    <>
      <path d="M8 3h32v42H8z" />
      <path className={HOT} d="M13 10h6v5h-6zM13 21h6v5h-6zM13 32h6v5h-6z" />
      <path className={CUT} d="M22 11h13v3H22zM22 22h13v3H22zM22 33h9v3h-9z" />
    </>
  ),
  /** A flag on the timeline. */
  moment: (
    <>
      <path d="M20 5h4v33h-4zM3 38h42v5H3z" />
      <path className={HOT} d="M24 6h18l-6 8 6 8H24z" />
    </>
  ),
  /** A safe. */
  vault: (
    <>
      <path d="M4 5h40v34H4zM8 39h8v5H8zM32 39h8v5h-8z" />
      <circle className={HOT} cx="25" cy="22" r="10" />
      <path d="M23 15h4v14h-4zM18 20h14v4H18z" />
    </>
  ),
  /** How far the knob goes. */
  preset: (
    <>
      <path d="M3 12h42v5H3zM3 31h42v5H3z" />
      <path className={HOT} d="M12 7h8v15h-8zM29 26h8v15h-8z" />
    </>
  ),
  /** A code the camera reads. */
  qr: (
    <>
      <path d="M4 4h17v17H4zM27 4h17v17H27zM4 27h17v17H4zM27 27h7v7h-7zM37 27h7v7h-7zM32 35h6v5h-6zM38 39h6v5h-6zM27 40h5v4h-5z" />
      <path className={CUT} d="M8 8h9v9H8zM31 8h9v9h-9zM8 31h9v9H8z" />
      <path
        className={HOT}
        d="M10.500 10.500h4v4h-4zM33.500 10.500h4v4h-4zM10.500 33.500h4v4h-4z"
      />
    </>
  ),
  /** The time it takes. */
  delay: (
    <>
      <path d="M5 5h38v38H5z" />
      <path className={CUT} d="M9 9h30v30H9z" />
      <path className={HOT} d="M22 13h4v13h-4zM22 22h12v4H22z" />
    </>
  ),
  /** Kept apart, to go back to it. */
  backup: (
    <>
      <path d="M4 12h15l4 5h21v25H4z" />
      <path className={HOT} d="M24 21l8 9h-5v7h-6v-7h-5z" />
    </>
  ),
} as const;

export type WordName = keyof typeof ICONS;

export function WordIcon({ name }: { name: string }) {
  if (!Object.hasOwn(ICONS, name)) {
    throw new Error(`There is no picture for the word: ${name}`);
  }
  return (
    <svg className="editorial-word" viewBox="0 0 48 48" aria-hidden="true">
      {ICONS[name as WordName]}
    </svg>
  );
}
