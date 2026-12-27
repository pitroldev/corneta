import type { ReactNode } from "react";
import { BARS, BRASS, CREAM, INK } from "../_bars/bars";
import { PLATFORM_LOGOS } from "../_components/platform-logos";
import { DISPLAY_FONT, LABEL_FONT } from "./fonts";

export function CardFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "44px 56px",
        color: INK,
        background: CREAM,
        fontFamily: LABEL_FONT,
        fontWeight: 700,
      }}
    >
      {children}
    </div>
  );
}

/** The tile of `app/icon.svg` with the name beside it. */
export function BrandMark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <g transform="rotate(-6 30 30)">
          <rect x="11" y="12" width="48" height="48" rx="8" fill={INK} />
          <rect
            x="6"
            y="6"
            width="48"
            height="48"
            rx="8"
            fill={BRASS}
            stroke={INK}
            strokeWidth="2"
          />
          <g transform="translate(10.8 10.8) scale(1.6)">
            <path d="M3.4 9.1 13 5.9V18.1L3.4 14.9Z" fill={INK} />
            <rect
              x="4.7"
              y="13.9"
              width="2.5"
              height="4.6"
              rx="1.1"
              fill={INK}
            />
            <path
              d="M15.6 8.4a5 5 0 0 1 0 7.2M17.8 6.4a8 8 0 0 1 0 11.2"
              stroke={INK}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </g>
        </g>
      </svg>
      <span
        style={{
          fontFamily: DISPLAY_FONT,
          fontSize: 50,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: -1,
          paddingTop: 6,
        }}
      >
        Corneta
      </span>
    </div>
  );
}

/** Satori applies the letter spacing to the spaces too, so the words are laid out one by one. */
export function Words({
  text,
  size,
  wrap = false,
}: {
  text: string;
  size: number;
  wrap?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: wrap ? "wrap" : "nowrap",
        columnGap: size * 0.2,
        fontFamily: DISPLAY_FONT,
        fontSize: size,
        fontWeight: 800,
        lineHeight: 1.02,
        letterSpacing: size * -0.025,
      }}
    >
      {text.split(" ").map((word, i) => (
        <span key={i}>{word}</span>
      ))}
    </div>
  );
}

/** One bar per platform along the bottom edge; `heights` go left to right. */
export function CardBars({
  heights,
  logo = 0,
}: {
  heights: readonly number[];
  logo?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        right: 0,
        bottom: 0,
        left: 0,
        display: "flex",
        alignItems: "flex-end",
      }}
    >
      {BARS.map(({ id, color, mark }, i) => (
        <div
          key={id}
          style={{
            height: heights[i],
            display: "flex",
            flex: 1,
            padding: 20,
            background: color,
          }}
        >
          {logo > 0 && (
            <svg width={logo} height={logo} viewBox="0 0 24 24">
              <path d={PLATFORM_LOGOS[id]} fill={mark} />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}
