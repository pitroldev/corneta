import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  clockAt,
  curveShape,
  levelAt,
  placeOf,
  readingNear,
  type AudienceCurve,
} from "../../lib/audienceCurve";
import { useI18n } from "../../lib/i18n";
import type { PlaybackSource } from "../../lib/playbackClock";
import { cn } from "../../lib/utils";

interface ChartDot {
  id: string;
  /** Milliseconds of live. */
  place: number;
}

const WIDTH = 1000;
/** A pointer this close to a moment is meant for it. */
const TOUCH_PX = 16;
/** The least share of the live where "no data" fits. */
const GAP_LABEL = 0.14;
const NO_DOTS: ChartDot[] = [];

const percent = (part: number) => `${part * 100}%`;

/** The audience along a live: one line from zero, read by pointing at it or with the arrow keys. */
export function AudienceChart({
  curve,
  height = 216,
  dots = NO_DOTS,
  picked = null,
  place,
  onPlace,
  onPick,
  onWatch,
  playback,
  actions,
}: {
  /** With at least one reading. */
  curve: AudienceCurve;
  height?: number;
  dots?: readonly ChartDot[];
  picked?: string | null;
  /** The point being read while the pointer is away, in milliseconds of live. */
  place: number;
  onPlace: (place: number) => void;
  onPick?: (id: string) => void;
  /** Enter plays the recording from the point being read. */
  onWatch?: () => void;
  playback?: PlaybackSource;
  /** What can be done with the point being read. */
  actions?: ReactNode;
}) {
  const { t, tp, fmt } = useI18n();
  const id = useId();
  const [over, setOver] = useState<{ place: number; dot?: string } | null>(
    null,
  );
  const { values, at, measured, span, top, ticks, gaps } = curve;
  const shape = useMemo(
    () => curveShape(curve, WIDTH, height),
    [curve, height],
  );
  const now = over?.place ?? place;
  const near = readingNear(curve, now);
  const value = near < 0 ? null : values[measured[near]];
  const time = fmt.time(clockAt(curve, now));
  const when = t("reports.audience.at", { time });
  const missing = t("reports.audience.hole", { time });

  const aim = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(box.width, event.clientX - box.left));
    const away = (dot: ChartDot) =>
      Math.abs((dot.place / span) * box.width - x);
    const dot = dots.reduce<ChartDot | null>(
      (best, one) =>
        away(one) <= TOUCH_PX && (!best || away(one) < away(best)) ? one : best,
      null,
    );
    if (dot) return { place: dot.place, dot: dot.id };
    const free = (x / Math.max(1, box.width)) * span;
    const reading = readingNear(curve, free);
    return { place: reading < 0 ? free : at[measured[reading]] };
  };

  const last = measured.length - 1;
  // Inside a hole the keys start from the reading after it.
  const index =
    near >= 0
      ? near
      : Math.max(
          0,
          measured.findIndex((i) => at[i] >= now),
        );
  const walk = (event: KeyboardEvent) => {
    if (event.key === "Enter" && onWatch) {
      event.preventDefault();
      onWatch();
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const next = {
      ArrowRight: index + step,
      ArrowUp: index + step,
      ArrowLeft: index - step,
      ArrowDown: index - step,
      PageUp: index + 10,
      PageDown: index - 10,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setOver(null);
    onPlace(at[measured[Math.max(0, Math.min(last, next))]]);
  };

  const first = values[measured[0]]!;
  const peakTime = fmt.time(clockAt(curve, curve.peakAt));
  const summary = [
    last > 0
      ? t("reports.audience.aria", {
          start: fmt.num(first),
          peak: fmt.num(curve.peak),
          time: peakTime,
          end: fmt.num(values[measured[last]]!),
        })
      : t("reports.audience.single", {
          peak: fmt.num(first),
          time: peakTime,
        }),
    gaps.length > 0 &&
      tp("reports.audience.gaps", gaps.length, { count: gaps.length }),
  ];
  const hours = [0, span / 2, span].map((x) => fmt.time(clockAt(curve, x)));

  return (
    <div className="min-w-0">
      <div className="mb-5 flex min-h-8 items-center gap-3">
        <h3 id={`${id}-title`} className="mr-auto text-lg">
          {t("reports.audience.title")}
        </h3>
        <p
          className="shrink-0 text-[13px] tabular-nums text-ink-muted"
          aria-hidden
        >
          {value == null ? (
            missing
          ) : (
            <>
              <b className="font-display text-xl font-extrabold text-ink">
                {fmt.num(value)}
              </b>{" "}
              {when}
            </>
          )}
        </p>
        {actions && <div className="-mr-1.5 flex shrink-0">{actions}</div>}
      </div>
      <p id={`${id}-summary`} className="sr-only">
        {summary.filter(Boolean).join(" ")}
      </p>
      <div className="flex text-[11px] tabular-nums text-ink-faint">
        <div
          className="relative mr-2.5 shrink-0"
          style={{ height }}
          aria-hidden
        >
          <span className="invisible">{fmt.num(ticks[ticks.length - 1])}</span>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: percent(1 - tick / top) }}
            >
              {fmt.num(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="slider"
            tabIndex={0}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-summary`}
            aria-valuemin={0}
            aria-valuemax={last}
            aria-valuenow={index}
            aria-valuetext={
              value == null ? missing : `${fmt.num(value)} ${when}`
            }
            onKeyDown={walk}
            onPointerMove={(event) => setOver(aim(event))}
            onPointerLeave={() => setOver(null)}
            onClick={(event) => {
              const target = aim(event as PointerEvent<HTMLDivElement>);
              if (target.dot && onPick) onPick(target.dot);
              else onPlace(target.place);
            }}
            className="relative cursor-pointer"
            style={{ height }}
          >
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute inset-x-0 h-px bg-surface-3"
                style={{ top: percent(1 - tick / top) }}
              />
            ))}
            {gaps.map(({ from, to }) => (
              <span
                key={from}
                className="absolute inset-y-0 grid place-items-center bg-surface-2"
                style={{
                  left: percent(from / span),
                  width: percent((to - from) / span),
                }}
              >
                {(to - from) / span >= GAP_LABEL && t("reports.audience.gap")}
              </span>
            ))}
            <svg
              viewBox={`0 0 ${WIDTH} ${height}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
              aria-hidden
            >
              <path d={shape.area} fill="var(--color-brass)" opacity=".1" />
              <path
                d={shape.line}
                fill="none"
                stroke="var(--color-brass)"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              className="absolute inset-y-0 w-px -translate-x-1/2 bg-ink-faint"
              style={{ left: percent(now / span) }}
            />
            {playback && <Playhead source={playback} curve={curve} />}
            {dots.map((dot) => {
              const level = levelAt(curve, dot.place);
              const chosen = dot.id === picked;
              return (
                <span
                  key={dot.id}
                  className={cn(
                    "absolute -translate-1/2 rounded-full border-2 transition-[width,height]",
                    chosen ? "z-10 size-[18px]" : "size-3.5",
                    over?.dot === dot.id && "size-[18px]",
                    level === null
                      ? "border-ink-faint bg-surface"
                      : "border-surface",
                    level !== null && (chosen ? "bg-ink" : "bg-brass"),
                    level === null && chosen && "border-ink",
                  )}
                  style={{
                    left: percent(dot.place / span),
                    top: percent(1 - (level ?? 0) / top),
                  }}
                />
              );
            })}
          </div>
          <div className="mt-2.5 flex justify-between" aria-hidden>
            {hours
              .filter((hour, i) => hours.indexOf(hour) === i)
              .map((hour) => (
                <span key={hour}>{hour}</span>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Follows the video without drawing the report again. */
function Playhead({
  source,
  curve,
}: {
  source: PlaybackSource;
  curve: AudienceCurve;
}) {
  const line = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const move = () => {
      const el = line.current;
      const epoch = source.getSnapshot();
      if (!el) return;
      el.hidden = epoch === null;
      if (epoch !== null)
        el.style.left = percent(placeOf(curve, epoch) / curve.span);
    };
    move();
    return source.subscribe(move);
  }, [source, curve]);
  return (
    <span
      ref={line}
      hidden
      className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-brass"
    />
  );
}
