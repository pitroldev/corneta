import { useEffect, useRef, useState } from "react";
import { Check, Info } from "lucide-react";
import { cutClock, cutLength, type Cut } from "../../../lib/export/cuts";
import { useI18n } from "../../../lib/i18n";
import { pointAtGlobal, type ReplayIndex } from "../../../lib/replay";
import { cn } from "../../../lib/utils";
import type { PictureTaker } from "./pictures";

/** What became of a cut the last time it was saved. */
export type RowState = { saved: true } | { saved: false; reason: string };

export function CutRow({
  cut,
  replay,
  pictures,
  name,
  marked,
  picked,
  state,
  warning,
  disabled,
  onMark,
  onPick,
}: {
  cut: Cut;
  replay: ReplayIndex;
  pictures: PictureTaker | null;
  name: string;
  /** It will be saved. */
  marked: boolean;
  /** It is the one on the right. */
  picked: boolean;
  state?: RowState;
  /** The line below the list says it of some of the cuts, and this is one of them. */
  warning?: string;
  disabled: boolean;
  onMark: () => void;
  onPick: () => void;
}) {
  const { t, tp } = useI18n();
  const { flags, startMs, endMs } = cut;
  const look =
    flags.find((ms) => ms >= startMs && ms < endMs) ?? (startMs + endMs) / 2;
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-lg p-2.5 transition-colors",
        picked ? "bg-surface-3" : "bg-surface-2",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={marked}
        aria-label={t("cut.several.pick", { name })}
        disabled={disabled}
        onClick={onMark}
        className={cn(
          "relative grid size-6 shrink-0 place-items-center rounded-sm border-2 transition-colors after:absolute after:-inset-1.5 disabled:cursor-not-allowed",
          marked
            ? "border-brass bg-brass text-brass-ink"
            : "border-border hover:border-brass",
        )}
      >
        {marked && <Check className="size-4" strokeWidth={3.5} aria-hidden />}
      </button>
      <button
        type="button"
        data-cut={cut.id}
        aria-pressed={picked}
        disabled={disabled}
        onClick={onPick}
        className="flex min-w-0 flex-1 scroll-my-14 items-center gap-3 rounded-md text-left disabled:cursor-not-allowed"
      >
        <Picture
          replay={replay}
          pictures={pictures}
          ms={look}
          className={cn(
            "w-[clamp(64px,33%,104px)] transition-opacity",
            !marked && "opacity-45",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-3 font-display text-[15px] leading-tight font-bold wrap-anywhere">
            {name}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[13px] tabular-nums text-ink-muted">
            <span>
              {cutClock(startMs)} ·{" "}
              <span className="whitespace-nowrap">{cutLength(cut)}</span>
            </span>
            {warning && (
              <Info
                role="img"
                aria-label={warning}
                className="size-3.5 shrink-0 text-warn"
              />
            )}
          </span>
          {flags.length > 1 && (
            <span className="block text-[13px] text-ink-muted">
              {tp("cut.several.joined", flags.length)}
            </span>
          )}
          {state && (
            <span
              data-failed={state.saved ? undefined : ""}
              className={cn(
                "mt-0.5 flex scroll-my-6 items-start gap-1 text-[13px] font-semibold",
                state.saved ? "text-ok" : "text-bad",
              )}
            >
              {state.saved && (
                <Check
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={3}
                  aria-hidden
                />
              )}
              {state.saved ? t("cut.saved.row") : state.reason}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** Taken only once it is on the screen, because a list may be long. */
function Picture({
  replay,
  pictures,
  ms,
  className,
}: {
  replay: ReplayIndex;
  pictures: PictureTaker | null;
  ms: number;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [picture, setPicture] = useState<string>();
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) =>
      setSeen(entry.isIntersecting),
    );
    watcher.observe(box.current!);
    return () => watcher.disconnect();
  }, []);
  const point = pointAtGlobal(replay, ms);
  const path = point && replay.segments[point.index].path;
  const seconds = point?.localSec ?? 0;
  useEffect(() => {
    if (!seen || !pictures || !path) return;
    const stop = new AbortController();
    pictures.read(path, seconds, stop.signal).then(
      (taken) => {
        if (!stop.signal.aborted) setPicture(taken);
      },
      () => {},
    );
    return () => stop.abort();
  }, [path, pictures, seconds, seen]);
  return (
    <span
      ref={box}
      className={cn(
        "block aspect-video shrink-0 overflow-hidden rounded-md bg-night",
        className,
      )}
    >
      {picture && (
        <img src={picture} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}
