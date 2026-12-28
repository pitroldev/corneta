import { useMemo } from "react";
import { Check, Film } from "lucide-react";
import {
  COLUMN_GAP,
  leads,
  momentColumns,
  type Lead,
} from "../../lib/bestMoments";
import {
  clockAt,
  curveShape,
  levelAt,
  placeOf,
  type AudienceCurve,
} from "../../lib/audienceCurve";
import { useI18n } from "../../lib/i18n";
import { lasted } from "../../lib/liveDays";
import type { ReportMoment } from "../../lib/reportMoments";
import { cn } from "../../lib/utils";

const WIDTH = 1000;
/** Above the curve, where the lines leave the moments, and how far apart the ones that turn run. */
const REACH = 16;
const LANE = 8;
/** Shorter than this, five hours along the curve would repeat themselves. */
const SHORT_MS = 5 * 60_000;

const percent = (share: number) => `${share * 100}%`;

/** The audience of the live with its best moments over it, each one tied to when it happened. */
export function EndedMoments({
  moments,
  curve,
  startedAt,
  spanMs,
  cuts,
  slim,
}: {
  /** Null while they are being looked for. */
  moments: readonly ReportMoment[] | null;
  /** Null when no platform counted the audience. */
  curve: AudienceCurve | null;
  startedAt: number;
  spanMs: number;
  /** What there is to choose from the recording; absent when the live has none. */
  cuts?: {
    left: ReadonlySet<string>;
    onToggle: (id: string) => void;
    frames: Record<string, string | null | undefined>;
  };
  slim: boolean;
}) {
  const { t } = useI18n();
  const { columns, places, lines } = useMemo(() => {
    const places = (moments ?? []).map(({ t }) =>
      Math.min(
        1,
        curve
          ? placeOf(curve, t) / curve.span
          : Math.max(0, t - startedAt) / spanMs,
      ),
    );
    const columns = curve ? momentColumns(places) : places.map((_, i) => i);
    return { places, columns, lines: curve ? leads(places, columns) : [] };
  }, [moments, curve, startedAt, spanMs]);
  const chosen = (id: string) => !cuts?.left.has(id);
  return (
    <div
      className={cn(
        "relative rounded-lg bg-surface",
        slim ? "px-5 py-3.5" : "px-6 pb-4 pt-5",
      )}
    >
      <div
        role="group"
        aria-label={t("golive.ended.best")}
        aria-busy={moments === null}
        className="grid grid-cols-3"
        style={{ columnGap: percent(COLUMN_GAP) }}
      >
        {moments
          ? moments.map((moment, i) => (
              <Best
                key={moment.id}
                column={columns[i]}
                along={lines[i]?.along ?? 0}
                text={moment.text}
                seconds={(places[i] * (curve?.span ?? spanMs)) / 1000}
                chosen={chosen(moment.id)}
                frame={cuts?.frames[moment.id]}
                onToggle={cuts && (() => cuts.onToggle(moment.id))}
              />
            ))
          : [0, 1, 2].map((column) => <Placeholder key={column} />)}
      </div>
      {curve && (
        <Curve
          curve={curve}
          height={slim ? 88 : 132}
          points={lines.map((line, i) => ({
            ...line,
            id: moments![i].id,
            chosen: chosen(moments![i].id),
          }))}
        />
      )}
    </div>
  );
}

const PICTURE = "relative block overflow-hidden rounded-md bg-surface-3";
const RATIO = { aspectRatio: "220 / 104" };

const Placeholder = () => (
  <span className="block animate-pulse" aria-hidden>
    <span className={PICTURE} style={RATIO} />
    <span className="mt-2 block h-4 w-1/2 rounded bg-surface-3" />
  </span>
);

/** One moment: with a recording, a picture to choose; without one, only what it was. */
function Best({
  column,
  along,
  text,
  seconds,
  chosen,
  frame,
  onToggle,
}: {
  column: number;
  /** Where in its column the line to the curve leaves, from 0 to 1. */
  along: number;
  text: string;
  /** How far into the live it happened. */
  seconds: number;
  chosen: boolean;
  /** Undefined while it is being read, null when it cannot be. */
  frame: string | null | undefined;
  onToggle?: () => void;
}) {
  const { fmt } = useI18n();
  const place = { gridColumn: column + 1, gridRow: 1 };
  const caption = (
    <span className="flex min-w-0 items-baseline gap-2">
      <span
        className={cn(
          "truncate font-display text-[15px] font-bold",
          !chosen && "text-ink-faint",
        )}
      >
        {text}
      </span>
      <span
        className={cn(
          "shrink-0 text-[13px] tabular-nums text-ink-muted",
          // Without a picture over it, only being close says which name it is about.
          onToggle && "ml-auto",
        )}
      >
        {lasted(seconds, fmt)}
      </span>
    </span>
  );
  if (!onToggle)
    return (
      // Its line always leaves from under the words, however short they are.
      <span title={text} className="flex min-w-0" style={place}>
        <span style={{ flexGrow: along }} />
        {caption}
        <span style={{ flexGrow: 1 - along }} />
      </span>
    );
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={chosen}
      title={text}
      onClick={onToggle}
      className="group min-w-0 rounded-md text-left"
      style={place}
    >
      <span
        className={cn(
          PICTURE,
          "mb-1.5 outline-3 transition-[outline-color]",
          chosen ? "outline-brass" : "outline-transparent",
          frame === undefined && "animate-pulse",
        )}
        style={RATIO}
      >
        {frame ? (
          <img
            src={frame}
            alt=""
            draggable={false}
            className={cn(
              "size-full object-cover transition-opacity",
              !chosen && "opacity-35 group-hover:opacity-70",
            )}
          />
        ) : (
          frame === null && (
            <Film
              className="absolute inset-0 m-auto size-6 text-ink-faint"
              aria-hidden
            />
          )
        )}
        <span
          className={cn(
            "absolute right-2 top-2 grid size-7 place-items-center rounded-sm",
            chosen
              ? "bg-brass text-brass-ink"
              : "border-2 border-ink/70 bg-bg/70",
          )}
        >
          {chosen && <Check className="size-[18px]" strokeWidth={3.5} />}
        </span>
      </span>
      {caption}
    </button>
  );
}

function Curve({
  curve,
  height,
  points,
}: {
  curve: AudienceCurve;
  height: number;
  points: (Lead & { id: string; chosen: boolean })[];
}) {
  const { t, fmt } = useI18n();
  const shape = useMemo(
    () => curveShape(curve, WIDTH, height),
    [curve, height],
  );
  const turns = points.filter(({ from, to }) => from !== to);
  const top = points.length
    ? REACH + LANE * Math.max(0, ...turns.map(({ lane }) => lane + 1))
    : 4;
  const heightOf = (to: number) =>
    top + height * (1 - (levelAt(curve, to * curve.span) ?? 0) / curve.top);
  const { values, measured, span } = curve;
  const marks = span < SHORT_MS ? [0, 1] : [0, 0.25, 0.5, 0.75, 1];
  return (
    <>
      <div className="relative" style={{ height: top + height }}>
        <svg
          viewBox={`0 0 ${WIDTH} ${top + height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          role="img"
          aria-label={t("reports.audience.aria", {
            start: fmt.num(values[measured[0]]!),
            peak: fmt.num(curve.peak),
            time: fmt.time(clockAt(curve, curve.peakAt)),
            end: fmt.num(values[measured[measured.length - 1]]!),
          })}
        >
          <g transform={`translate(0 ${top})`}>
            <path d={shape.area} fill="var(--color-brass)" opacity=".13" />
            <path
              d={shape.line}
              fill="none"
              stroke="var(--color-brass)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          {points.map(({ id, from, to, lane, chosen }) => (
            <path
              key={id}
              d={`M${from * WIDTH} 5${from === to ? "" : `V${REACH + LANE * lane}H${to * WIDTH}`}V${Math.max(5, heightOf(to) - 9)}`}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
              opacity={chosen ? 1 : 0.35}
            />
          ))}
        </svg>
        {points.map(({ id, to, chosen }) => (
          <span
            key={id}
            aria-hidden
            className={cn(
              "absolute size-4 -translate-1/2 rounded-full border-3 border-surface bg-ink transition-opacity",
              !chosen && "opacity-35",
            )}
            style={{ left: percent(to), top: heightOf(to) }}
          />
        ))}
      </div>
      <div
        aria-hidden
        className="mt-2 flex justify-between text-[13px] tabular-nums text-ink-faint"
      >
        {marks.map((mark) => (
          <span key={mark}>{fmt.time(clockAt(curve, mark * span))}</span>
        ))}
      </div>
    </>
  );
}
