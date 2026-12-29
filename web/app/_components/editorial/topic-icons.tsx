import type { ReactNode } from "react";
import type { EditorialCategory } from "@/lib/editorial/types";
import { WordIcon, type WordName } from "./word-icons";

const HOT = "is-hot";
const CUT = "is-cut";

/** A topic borrows the picture of a word, or has one drawn on the same 48 by 48 square. */
const ICONS: Record<EditorialCategory, WordName | { shape: ReactNode }> = {
  /** The bottom of a staircase. */
  "getting-started": {
    shape: (
      <>
        <path d="M3 43V31h14V20h14V9h14v34z" />
        <path className={HOT} d="M5 17h10v10H5z" />
      </>
    ),
  },
  "streaming-software": "obs",
  platforms: "multistream",
  quality: "preset",
  /** A signal going out. */
  "during-the-stream": {
    shape: (
      <>
        <path d="M2 10h5v28H2zM10 16h5v16h-5zM33 16h5v16h-5zM41 10h5v28h-5z" />
        <circle className={HOT} cx="24" cy="24" r="7" />
      </>
    ),
  },
  "chat-and-alerts": {
    shape: (
      <>
        <path d="M3 5h32v21H17l-8 8v-8H3z" />
        <path className={CUT} d="M8 11h22v3H8zM8 17h14v3H8z" />
        <path className={CUT} d="M18 21h30v20H18z" />
        <path className={HOT} d="M21 24h24v14h-4v7l-7-7H21z" />
      </>
    ),
  },
  "reports-and-data": {
    shape: (
      <>
        <path d="M3 41h42v4H3zM6 27h8v12H6zM16 19h8v20h-8zM36 23h8v16h-8z" />
        <path className={HOT} d="M26 6h8v33h-8z" />
      </>
    ),
  },
  troubleshooting: {
    shape: (
      <>
        <path d="M24 3l23 41H1z" />
        <path className={HOT} d="M21 17h6v14h-6zM21 34h6v6h-6z" />
      </>
    ),
  },
  multistream: "multistream",
  operations: "delay",
  security: "vault",
  /** Two spec sheets side by side. */
  comparisons: {
    shape: (
      <>
        <path d="M3 7h19v34H3z" />
        <path className={HOT} d="M26 7h19v34H26z" />
        <path
          className={CUT}
          d="M7 13h11v3H7zM7 21h11v3H7zM7 29h6v3H7zM30 13h11v3H30zM30 21h6v3h-6zM30 29h11v3H30z"
        />
      </>
    ),
  },
};

export function TopicIcon({ category }: { category: EditorialCategory }) {
  const icon = ICONS[category];
  return typeof icon === "string" ? (
    <WordIcon name={icon} />
  ) : (
    <svg className="editorial-word" viewBox="0 0 48 48" aria-hidden="true">
      {icon.shape}
    </svg>
  );
}
