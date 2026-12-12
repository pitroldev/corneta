import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { cn, readableInk } from "../lib/utils";
import {
  downsampleSeries,
  projectPath,
  peakOf,
  type PathGeometry,
} from "../lib/chartPath";
import type { PlaybackSource } from "../lib/playbackClock";

const STATIC_PLAYBACK: PlaybackSource = {
  subscribe: () => () => {},
  getSnapshot: () => null,
};

export interface ChartSeries {
  label: string;
  color: string;
  values: (number | null)[];
  dashed?: boolean;
}

export interface ChartMarker {
  index: number;
  color: string;
}

export interface ChartRefLine {
  value: number;
  label: string;
}

const EMPTY_MARKERS: ChartMarker[] = [];
export function LineChart({
  series: inputSeries,
  n,
  height = 160,
  yMax: yMaxProp,
  markers = EMPTY_MARKERS,
  formatValue,
  formatX,
  refLine,
  className,
  playhead: fixedPlayhead,
  playheadSource = STATIC_PLAYBACK,
  onSeek,
  ariaLabel,
}: {
  series: ChartSeries[];
  /** Sample count defining the x-axis. */
  n: number;
  height?: number;
  yMax?: number;
  markers?: ChartMarker[];
  formatValue?: (v: number) => string;
  formatX?: (i: number) => string;
  refLine?: ChartRefLine;
  className?: string;
  /** Replay cursor in fractional sample coordinates; null when outside the recording. */
  playhead?: number | null;
  playheadSource?: PlaybackSource;
  onSeek?: (i: number) => void;
  /** Accessible summary supplied by the caller; defaults to series names. */
  ariaLabel?: string;
}) {
  const light = useStore((state) => state.config?.settings.theme === "light");
  const series = useMemo(
    () =>
      inputSeries.map((item) => ({
        ...item,
        color: /^#(?:ffb323|e0b040)$/i.test(item.color)
          ? "var(--color-brass-text)"
          : item.color.startsWith("#")
            ? readableInk(item.color, light)
            : item.color,
      })),
    [inputSeries, light],
  );
  const playhead = useRef<HTMLDivElement>(null);
  const bounds = useRef<DOMRect | null>(null);
  const hoverFrame = useRef(0);
  useLayoutEffect(() => () => cancelAnimationFrame(hoverFrame.current), []);
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Match the viewBox to the container to avoid letterboxing without distorting labels.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const updateWidth = (nextWidth: number) => {
      const rounded = Math.max(240, Math.round(nextWidth));
      setWidth((current) => (current === rounded ? current : rounded));
    };

    updateWidth(root.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;

    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        bounds.current = null;
        if (entry) updateWidth(entry.contentRect.width);
      });
    });
    observer.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const W = width;
  const H = height;
  const padL = 40;
  const padR = 10;
  const padT = 10;
  const padB = formatX ? 26 : 14;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const yMax = useMemo(() => yMaxProp ?? peakOf(series), [series, yMaxProp]);
  const xAt = (i: number) => padL + (n <= 1 ? 0 : (i / (n - 1)) * innerW);
  const yAt = (v: number) => padT + (1 - Math.min(v, yMax) / yMax) * innerH;
  const fmt = formatValue ?? ((v: number) => `${Math.round(v)}`);
  useLayoutEffect(() => {
    const cursor = playhead.current;
    if (!cursor) return;
    const update = () => {
      const position =
        fixedPlayhead === undefined
          ? playheadSource.getSnapshot()
          : fixedPlayhead;
      cursor.hidden = position == null || n < 2;
      if (position != null && n > 1)
        cursor.style.transform =
          "translate3d(" + (padL + (position / (n - 1)) * innerW) + "px,0,0)";
    };
    update();
    if (fixedPlayhead === undefined) return playheadSource.subscribe(update);
  }, [innerW, n, fixedPlayhead, playheadSource]);
  const sampled = useMemo(
    () => series.map((s) => downsampleSeries(s.values)),
    [series],
  );
  const paths = useMemo(() => {
    const geo: PathGeometry = { n, yMax, padL, padT, innerW, innerH };
    return sampled.map((points) => projectPath(points, geo));
  }, [innerH, innerW, n, sampled, yMax]);

  const canvas = useMemo(() => {
    const xAt = (i: number) => padL + (n <= 1 ? 0 : (i / (n - 1)) * innerW);
    const yAt = (v: number) => padT + (1 - Math.min(v, yMax) / yMax) * innerH;
    const fmt = formatValue ?? ((v: number) => String(Math.round(v)));
    const groups = new Map<string, Set<number>>();
    for (const marker of markers) {
      const columns = groups.get(marker.color) ?? new Set<number>();
      columns.add(Math.round(xAt(marker.index)));
      groups.set(marker.color, columns);
    }
    const markerPaths = Array.from(groups, ([color, cols]) => [
      color,
      Array.from(cols, (x) => "M" + x + " " + padT + "V" + (H - padB)).join(""),
    ]);

    const ticks = [1, 0.5, 0].map((f) => yMax * f);
    const xTicks =
      formatX && n > 1
        ? [...new Set([0, 1 / 3, 2 / 3, 1].map((f) => Math.round(f * (n - 1))))]
        : [];

    return (
      <g>
        {" "}
        {ticks.map((tv, i) => (
          <g key={i}>
            <line
              x1={padL}
              y1={yAt(tv)}
              x2={W - padR}
              y2={yAt(tv)}
              className="text-border-soft"
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={padL - 6}
              y={yAt(tv) + 3}
              textAnchor="end"
              className="fill-ink-faint text-[10px]"
            >
              {fmt(tv)}
            </text>
          </g>
        ))}
        {formatX &&
          xTicks.map((ti, k) => (
            <text
              key={`x${k}`}
              x={xAt(ti)}
              y={H - padB + 14}
              textAnchor={
                k === 0 ? "start" : k === xTicks.length - 1 ? "end" : "middle"
              }
              className="fill-ink-faint text-[10px]"
            >
              {formatX(ti)}
            </text>
          ))}
        {refLine && refLine.value <= yMax && (
          <g>
            <line
              x1={padL}
              y1={yAt(refLine.value)}
              x2={W - padR}
              y2={yAt(refLine.value)}
              className="text-bad"
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
              opacity={0.7}
            />
            <text
              x={W - padR}
              y={yAt(refLine.value) - 4}
              textAnchor="end"
              className="fill-bad text-[10px] font-semibold"
            >
              {refLine.label}
            </text>
          </g>
        )}
        {markerPaths.map(([color, d]) => (
          <path
            key={color}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
            opacity={0.65}
          />
        ))}
        {series.map((s, i) => (
          <g key={`s${i}`}>
            <path
              d={paths[i]}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray={s.dashed ? "5 4" : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {n <= 50
              ? s.values.map((value, idx) =>
                  value != null && Number.isFinite(value) ? (
                    <circle
                      key={`pt-${idx}`}
                      cx={xAt(idx)}
                      cy={yAt(value)}
                      r={2.5}
                      fill={s.color}
                    />
                  ) : null,
                )
              : null}
          </g>
        ))}
      </g>
    );
  }, [
    W,
    H,
    padB,
    markers,
    formatValue,
    formatX,
    series,
    refLine,
    n,
    innerW,
    innerH,
    yMax,
    paths,
  ]);
  const indexAtEvent = (e: React.MouseEvent<SVGSVGElement>): number | null => {
    const el = svgRef.current;
    if (!el || n <= 1) return null;
    const rect = (bounds.current ??= el.getBoundingClientRect());
    const x = ((e.clientX - rect.left) * W) / Math.max(1, rect.width);
    const i = Math.round(((x - padL) / innerW) * (n - 1));
    return Math.max(0, Math.min(n - 1, i));
  };

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const i = indexAtEvent(e);
    cancelAnimationFrame(hoverFrame.current);
    if (i != null)
      hoverFrame.current = requestAnimationFrame(() => setHover(i));
  };

  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSeek) return;
    const i = indexAtEvent(e);
    if (i != null) onSeek(i);
  };

  const onKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!onSeek || n <= 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setHover((cur) =>
        cur == null ? 0 : Math.min(n - 1, cur + (e.shiftKey ? 10 : 1)),
      );
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setHover((cur) =>
        cur == null ? n - 1 : Math.max(0, cur - (e.shiftKey ? 10 : 1)),
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setHover(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHover(n - 1);
    } else if ((e.key === "Enter" || e.key === " ") && hover != null) {
      e.preventDefault();
      onSeek(hover);
    }
  };

  const renderTooltip = () => {
    if (hover == null) return null;
    const rows = series
      .map((s) => ({ label: s.label, color: s.color, v: s.values[hover] }))
      .filter(
        (r): r is { label: string; color: string; v: number } => r.v != null,
      );
    if (!rows.length) return null;
    const bx = xAt(hover);
    const title = formatX ? formatX(hover) : null;
    const lines = rows.map((r) => `${r.label}: ${fmt(r.v)}`);
    return (
      <>
        <svg
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 overflow-visible"
          viewBox={"0 0 " + W + " " + H}
          width="100%"
          height={H}
        >
          <line
            x1={bx}
            y1={padT}
            x2={bx}
            y2={H - padB}
            className="text-ink-faint"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
          {rows.map((r, i) => (
            <circle key={i} cx={bx} cy={yAt(r.v)} r={3} fill={r.color} />
          ))}
        </svg>
        <div
          aria-hidden
          className="pointer-events-none absolute z-10 w-max max-w-[75%] rounded border border-border bg-surface-3 px-2 py-1 text-[11px] font-semibold text-ink pop-sm"
          style={{
            top: padT + 2,
            ...(bx > W / 2 ? { right: W - bx + 8 } : { left: bx + 8 }),
          }}
        >
          {title && <div className="font-bold">{title}</div>}
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span
                className="size-2 shrink-0"
                style={{ background: r.color }}
              />
              <span className="min-w-0 break-words">{lines[i]}</span>
            </div>
          ))}
        </div>
      </>
    );
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative w-full min-w-0 [contain-intrinsic-size:auto_200px] [content-visibility:auto]",
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {onSeek && hover != null
          ? [
              formatX?.(hover),
              ...series.map(
                (s) =>
                  s.label +
                  " " +
                  (s.values[hover] != null ? fmt(s.values[hover]!) : "–"),
              ),
            ].join(", ")
          : ""}
      </span>
      <svg
        ref={svgRef}
        role={onSeek ? "slider" : "img"}
        aria-valuemin={onSeek ? 0 : undefined}
        aria-valuemax={onSeek ? Math.max(0, n - 1) : undefined}
        aria-valuenow={
          onSeek ? Math.min(hover ?? n - 1, Math.max(0, n - 1)) : undefined
        }
        aria-valuetext={
          onSeek && hover != null
            ? [
                formatX?.(hover),
                ...series.map(
                  (s) =>
                    s.label +
                    " " +
                    (s.values[hover] != null ? fmt(s.values[hover]!) : "–"),
                ),
              ]
                .filter(Boolean)
                .join(", ")
            : undefined
        }
        onMouseEnter={(e) => {
          bounds.current = e.currentTarget.getBoundingClientRect();
        }}
        aria-label={ariaLabel ?? series.map((s) => s.label).join(", ")}
        tabIndex={onSeek ? 0 : undefined}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        className={cn(
          "overflow-visible",
          onSeek &&
            "cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass",
        )}
        onMouseMove={onMove}
        onMouseLeave={() => {
          cancelAnimationFrame(hoverFrame.current);
          bounds.current = null;
          setHover(null);
        }}
        onBlur={() => setHover(null)}
        onFocus={() => {
          if (onSeek && hover == null && n > 0) setHover(n - 1);
        }}
        onKeyDown={onKeyDown}
        onClick={onClick}
      >
        {canvas}
      </svg>
      <div
        ref={playhead}
        hidden
        aria-hidden
        className="pointer-events-none absolute left-0 w-0.5 bg-brass"
        style={{ top: padT, height: innerH }}
      />
      {renderTooltip()}

      {series.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {series.map((s, i) => (
            <span
              key={i}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted"
            >
              {s.dashed ? (
                <span
                  className="inline-block w-3.5 border-t-2 border-dashed"
                  style={{ borderColor: s.color }}
                />
              ) : (
                <span
                  className="size-2.5 rounded-sm"
                  style={{ background: s.color }}
                />
              )}{" "}
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
