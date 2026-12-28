import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Flag } from "lucide-react";
import {
  cutClock,
  cutLength,
  MIN_CUT_MS,
  moveCutEnd,
  type CutEnd,
  type CutRange,
} from "../../../lib/export/cuts";
import {
  placeOn,
  settleStrip,
  spreadLabels,
  stripAround,
  stripTiles,
  widenStrip,
  type StripView,
} from "../../../lib/export/strip";
import { useT } from "../../../lib/i18n";
import type { PlaybackSource } from "../../../lib/playbackClock";
import { pointAtGlobal, type ReplayIndex } from "../../../lib/replay";
import { cn } from "../../../lib/utils";
import type { PictureTaker } from "./pictures";

const SECOND = 1_000;
const FRAME = SECOND / 30;
/** A drag or a key held down asks for many stretches; only the one it stops at gets pictures. */
const CALM_MS = 250;

const inside = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
const percent = (fraction: number) => `${fraction * 100}%`;

/** A cut among what comes before and after it, with an end to pull on each side. */
export function Strip({
  replay,
  range,
  flags,
  pictures,
  clock,
  short = false,
  disabled = false,
  onChange,
  onShow,
}: {
  replay: ReplayIndex;
  range: CutRange;
  /** The moments it was made for. */
  flags: readonly number[];
  pictures: PictureTaker | null;
  /** Where the video is, while it plays the cut. */
  clock: PlaybackSource;
  short?: boolean;
  disabled?: boolean;
  onChange: (range: CutRange, end: CutEnd) => void;
  /** Someone pointed at an instant. */
  onShow: (ms: number) => void;
}) {
  const t = useT();
  const { totalMs } = replay;
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [seen, setView] = useState(() => stripAround(range, totalMs));
  const [held, setHeld] = useState<CutEnd | null>(null);
  const view = held ? seen : settleStrip(seen, range, totalMs);
  if (view !== seen) setView(view);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.offsetWidth);
    measure();
    const size = new ResizeObserver(measure);
    size.observe(el);
    return () => size.disconnect();
  }, []);

  const drag = useRef<{
    end: CutEnd;
    /** Between the pointer and the end it holds. */
    grab: number;
    x: number;
    at: number;
    frame: number;
    view: StripView;
    range: CutRange;
    letGo?: () => void;
  } | null>(null);
  const follow = (now: number) => {
    const by = drag.current;
    const el = box.current;
    if (!by || !el) return;
    by.frame = 0;
    const { left, width } = el.getBoundingClientRect();
    const x = by.x - by.grab - left;
    const beyond = by.end === "start" ? x <= 0 : x >= width;
    const before = by.view;
    if (beyond)
      by.view = widenStrip(before, by.end, inside(now - by.at, 0, 64), totalMs);
    by.at = now;
    const { fromMs, toMs } = by.view;
    const widened = fromMs !== before.fromMs || toMs !== before.toMs;
    if (widened) setView(by.view);
    const range = moveCutEnd(
      by.range,
      by.end,
      fromMs + inside(x / width, 0, 1) * (toMs - fromMs),
      totalMs,
    );
    if (range.startMs !== by.range.startMs || range.endMs !== by.range.endMs) {
      by.range = range;
      onChange(range, by.end);
    }
    // Held against its side, it goes on without the pointer moving.
    if (beyond && (by.end === "start" ? fromMs > 0 : toMs < totalMs))
      by.frame = requestAnimationFrame(follow);
  };
  const latest = useRef(follow);
  useEffect(() => {
    latest.current = follow;
  });
  const letGo = () => {
    const by = drag.current;
    if (!by) return;
    cancelAnimationFrame(by.frame);
    drag.current = null;
    by.letGo?.();
    setHeld(null);
  };
  useEffect(
    () => () => {
      const by = drag.current;
      if (!by) return;
      cancelAnimationFrame(by.frame);
      by.letGo?.();
    },
    [],
  );

  const place = (ms: number) => inside(placeOn(view, ms), 0, 1);
  const start = place(range.startMs);
  const end = place(range.endMs);
  const label = totalMs >= 3_600_000 ? 58 : 46;
  const [startLabel, endLabel] = spreadLabels(
    [start * width, end * width],
    width,
    label,
  );
  const least = Math.min(MIN_CUT_MS, totalMs);
  const settled =
    !held &&
    "transition-[left,right] duration-150 motion-reduce:transition-none";

  const handle = (which: CutEnd) => {
    const first = which === "start";
    const value = first ? range.startMs : range.endMs;
    const low = first ? 0 : range.startMs + least;
    const high = first ? range.endMs - least : totalMs;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const step = event.shiftKey ? 5 * SECOND : SECOND;
      const to = {
        ArrowLeft: value - step,
        ArrowDown: value - step,
        ArrowRight: value + step,
        ArrowUp: value + step,
        PageDown: value - 30 * SECOND,
        PageUp: value + 30 * SECOND,
        Home: low,
        End: high,
        ",": value - FRAME,
        ".": value + FRAME,
      }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      onChange(moveCutEnd(range, which, to, totalMs), which);
    };
    return (
      <button
        type="button"
        role="slider"
        // WebKit on macOS focuses a clicked button only when its tabIndex is explicit.
        tabIndex={0}
        disabled={disabled}
        aria-label={t(first ? "cut.start" : "cut.end")}
        aria-valuemin={Math.round(low / SECOND)}
        aria-valuemax={Math.round(high / SECOND)}
        aria-valuenow={Math.round(value / SECOND)}
        aria-valuetext={`${cutClock(value)} · ${cutLength(range)}`}
        className={cn(
          "absolute inset-y-0 z-10 grid w-5 cursor-ew-resize touch-none place-items-center bg-brass text-brass-ink after:absolute after:-inset-1.5 disabled:cursor-not-allowed",
          first ? "-translate-x-full rounded-l-md" : "rounded-r-md",
          settled,
        )}
        style={{ left: percent(first ? start : end) }}
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const { left, width } = box.current!.getBoundingClientRect();
          const edge = left + (first ? start : end) * width;
          drag.current = {
            end: which,
            grab: event.clientX - edge,
            x: event.clientX,
            at: performance.now(),
            frame: 0,
            view,
            range,
            letGo: pictures?.hold(),
          };
          setHeld(which);
          onChange(range, which);
        }}
        onPointerMove={(event) => {
          const by = drag.current;
          if (!by) return;
          by.x = event.clientX;
          by.frame ||= requestAnimationFrame((now) => latest.current(now));
        }}
        onPointerUp={() => {
          // The last move may still be waiting for its frame.
          if (drag.current?.frame) latest.current(drag.current.at);
          letGo();
        }}
        onLostPointerCapture={letGo}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden
          className="block h-6 w-[3px] rounded-full bg-brass-ink/70"
        />
      </button>
    );
  };

  return (
    <div className="px-5 pt-7 pb-2">
      <div
        ref={box}
        className={cn("relative select-none", short ? "h-12" : "h-[60px]")}
      >
        <div
          role="presentation"
          className="absolute inset-0 overflow-hidden rounded-[3px] bg-night"
          onPointerDown={(event) => {
            if (event.button !== 0 || disabled) return;
            const { left, width } = event.currentTarget.getBoundingClientRect();
            const at = inside((event.clientX - left) / width, 0, 1);
            onShow(view.fromMs + at * (view.toMs - view.fromMs));
          }}
        >
          <Tiles
            replay={replay}
            view={view}
            count={
              width && inside(Math.round(width / (short ? 85 : 106)), 4, 14)
            }
            pictures={held ? null : pictures}
          />
          {flags.map((ms) => {
            const at = placeOn(view, ms);
            return at < 0 || at > 1 ? null : (
              <Flag
                key={ms}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute bottom-0 z-10 size-4 -translate-x-1/2 fill-current text-tomato",
                  settled,
                )}
                style={{ left: percent(at) }}
              />
            );
          })}
        </div>
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 bg-night/75",
            settled,
          )}
          style={{ right: percent(1 - start) }}
        />
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 bg-night/75",
            settled,
          )}
          style={{ left: percent(end) }}
        />
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 border-y-4 border-(--color-brass)",
            settled,
          )}
          style={{ left: percent(start), right: percent(1 - end) }}
        />
        <Playhead clock={clock} view={view} />
        {handle("start")}
        {handle("end")}
        <span
          className="pointer-events-none absolute -top-6 -translate-x-1/2 whitespace-nowrap font-display text-base font-extrabold tabular-nums text-ink"
          style={{
            left: inside(
              ((start + end) / 2) * width,
              36,
              Math.max(36, width - 36),
            ),
          }}
        >
          {cutLength(range)}
        </span>
      </div>
      <div
        aria-hidden
        className="relative mt-2 h-5 text-[13px] tabular-nums text-ink-muted"
      >
        <span
          className="absolute -translate-x-1/2"
          style={{ left: startLabel }}
        >
          {cutClock(range.startMs)}
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: endLabel }}>
          {cutClock(range.endMs)}
        </span>
      </div>
    </div>
  );
}

/** Follows the video on its own, so the rest of the strip stands still while it plays. */
function Playhead({ clock, view }: { clock: PlaybackSource; view: StripView }) {
  const ms = useSyncExternalStore(clock.subscribe, clock.getSnapshot);
  const at = ms === null ? -1 : placeOn(view, ms);
  if (at < 0 || at > 1) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute -inset-y-1 z-20 w-[3px] -translate-x-1/2 rounded-full bg-white ring-1 ring-black/40"
      style={{ left: percent(at) }}
    />
  );
}

interface Tile extends StripView {
  key: string;
  picture: string;
}

/** Pictures stay where they belong in time while the strip changes, until the new ones are there. */
function Tiles({
  replay,
  view,
  count,
  pictures,
}: {
  replay: ReplayIndex;
  view: StripView;
  count: number;
  /** Null while it is no time to take any. */
  pictures: PictureTaker | null;
}) {
  const [tiles, setTiles] = useState<readonly Tile[]>([]);
  useEffect(() => {
    if (!pictures || !count) return;
    const stop = new AbortController();
    const spots = stripTiles(view, count).flatMap((tile) => {
      const at = pointAtGlobal(replay, (tile.fromMs + tile.toMs) / 2);
      return at
        ? [
            {
              ...tile,
              key: `${tile.fromMs}-${tile.toMs}`,
              path: replay.segments[at.index].path,
              seconds: at.localSec,
            },
          ]
        : [];
    });
    const keys = new Set(spots.map(({ key }) => key));
    const add = (spot: StripView & { key: string }, picture: string) =>
      setTiles((all) => [
        ...all.filter(({ key }) => key !== spot.key),
        { ...spot, picture },
      ]);
    const lacking = spots.filter((spot) => {
      const known = pictures.peek(spot.path, spot.seconds);
      if (known) add(spot, known);
      return !known;
    });
    const finish = () =>
      setTiles((all) => all.filter(({ key }) => keys.has(key)));
    if (!lacking.length) return finish();
    const timer = setTimeout(() => {
      void Promise.allSettled(
        lacking.map(async (spot) => {
          const { path, seconds } = spot;
          const picture = await pictures.read(path, seconds, stop.signal);
          if (!stop.signal.aborted) add(spot, picture);
        }),
      ).then(() => {
        if (!stop.signal.aborted) finish();
      });
    }, CALM_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [count, pictures, replay, view]);
  return tiles.map(({ key, fromMs, toMs, picture }) => {
    const left = placeOn(view, fromMs);
    const right = placeOn(view, toMs);
    return right <= 0 || left >= 1 ? null : (
      <img
        key={key}
        src={picture}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-y-0 h-full max-w-none object-cover"
        // A hair wider, or the background shows between two of them.
        style={{
          left: percent(left),
          width: `calc(${percent(right - left)} + 1px)`,
        }}
      />
    );
  });
}
