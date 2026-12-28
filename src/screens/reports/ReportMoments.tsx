import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, Play, Scissors } from "lucide-react";
import { IconButton } from "../../components/ui";
import { audienceCurve, clockAt, placeOf } from "../../lib/audienceCurve";
import { highlightPreviewEpoch } from "../../lib/export/moments";
import { useI18n } from "../../lib/i18n";
import { lasted } from "../../lib/liveDays";
import type { PlaybackSource } from "../../lib/playbackClock";
import { isCovered, type ReplayIndex } from "../../lib/replay";
import { lastMoment, type ReportAnalysis } from "../../lib/report";
import {
  reportMoments,
  topMoments,
  type ReportMoment,
} from "../../lib/reportMoments";
import type { SessionData } from "../../lib/types";
import { cn } from "../../lib/utils";
import { AudienceChart } from "./AudienceChart";
import { requestCut } from "./cuts/request";
import { CopyTimeButton } from "./ReportPrimitives";
import { relativeTime } from "./reportUtils";

/** The whole live at a glance: its audience, with what happened on top of it and in words beside it. */
export const ReportMoments = memo(function ReportMoments({
  data: { meta, samples, viewerSamples, clockJumps, markers },
  analysis: { highlights, viewers },
  counted,
  looking,
  replay,
  playback,
  onSeek,
  onWatch,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  /** Whether the live left any number at all. */
  counted: boolean;
  /** The chat is still being searched. */
  looking: boolean;
  /** Null when there is nothing to watch. */
  replay: ReplayIndex | null;
  playback: PlaybackSource;
  /** Takes the video there, if it is open. */
  onSeek: (epoch: number) => void;
  /** Opens the video there. */
  onWatch: (epoch: number) => void;
}) {
  const { t, fmt } = useI18n();
  const { startedAt } = meta;
  const endedAt = lastMoment({ meta, samples });
  const curve = useMemo(
    () =>
      viewers.hasData
        ? audienceCurve({
            startedAt,
            endedAt,
            samples: viewerSamples,
            jumps: clockJumps,
          })
        : null,
    [viewers.hasData, startedAt, endedAt, viewerSamples, clockJumps],
  );
  const moments = useMemo(
    () =>
      reportMoments(
        {
          highlights,
          markers,
          peak: curve && {
            t: clockAt(curve, curve.peakAt),
            viewers: curve.peak,
          },
        },
        { t, fmt },
      ),
    [curve, highlights, markers, t, fmt],
  );
  const top = useMemo(() => topMoments(moments), [moments]);
  const [all, setAll] = useState(false);
  const shown = all ? moments : top;

  const placeAt = (epoch: number) =>
    curve ? placeOf(curve, epoch) : Math.max(0, epoch - startedAt);
  const [picked, setPicked] = useState<{
    place: number;
    id: string | null;
  } | null>(null);
  const first = moments.find(({ kind }) => kind === "peak") ?? moments[0];
  const { place, id } = picked ?? {
    place: first ? placeAt(first.t) : 0,
    id: first?.id ?? null,
  };
  const startOf = (at: number, moment?: ReportMoment) => {
    if (!replay) return null;
    if (moment?.highlight)
      return highlightPreviewEpoch(moment.highlight, replay);
    const epoch = moment?.t ?? (curve ? clockAt(curve, at) : startedAt + at);
    return isCovered(replay, epoch) ? epoch : null;
  };
  const pick = (at: number, moment?: ReportMoment) => {
    setPicked({ place: at, id: moment?.id ?? null });
    const start = startOf(at, moment);
    if (start !== null) onSeek(start);
  };
  const moment = moments.find((one) => one.id === id);
  const start = startOf(place, moment);
  const watch = start === null ? undefined : () => onWatch(start);
  const cut = () =>
    requestCut({
      epoch: moment?.t ?? (curve ? clockAt(curve, place) : startedAt + place),
      kind: moment?.highlight?.kind ?? "marker",
      label: moment?.text ?? "",
    });

  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (all)
      list.current
        ?.querySelector('[aria-pressed="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [all, id]);

  const actions = (
    <>
      <CopyTimeButton time={relativeTime(0, place)} />
      {replay && (
        <IconButton
          label={t(watch ? "replay.seek.cta" : "replay.seek.notRecorded")}
          disabled={!watch}
          className="size-8"
          onClick={watch}
        >
          <Play className="size-4" />
        </IconButton>
      )}
      {replay && (
        <IconButton
          label={t(watch ? "cut.this" : "replay.seek.notRecorded")}
          disabled={!watch}
          className="size-8"
          onClick={cut}
        >
          <Scissors className="size-4" />
        </IconButton>
      )}
    </>
  );
  const dots = useMemo(
    () =>
      curve
        ? shown.map((moment) => ({
            id: moment.id,
            place: placeOf(curve, moment.t),
          }))
        : [],
    [curve, shown],
  );

  const found = (
    <div className={cn("flex flex-col", curve && all && "absolute inset-0")}>
      <div className="mb-2 flex min-h-8 items-center gap-2">
        <h3 className="mr-auto text-lg">{t("reports.moments.title")}</h3>
        {!curve && moments.length > 0 && actions}
      </div>
      <ul ref={list} className="-mx-2.5 min-h-0 overflow-y-auto">
        {shown.map((moment) => {
          const at = placeAt(moment.t);
          const chosen = moment.id === id;
          return (
            <li key={moment.id}>
              <button
                type="button"
                aria-pressed={chosen}
                onClick={() => pick(at, moment)}
                className={cn(
                  "flex w-full flex-col rounded-md px-2.5 py-2 text-left transition-colors focus-visible:-outline-offset-3!",
                  chosen ? "bg-surface-3" : "hover:bg-surface-2",
                )}
              >
                <span
                  className={cn(
                    "text-sm font-bold wrap-anywhere",
                    !chosen && "line-clamp-2",
                  )}
                >
                  {moment.text}
                </span>
                <span className="text-[13px] tabular-nums text-ink-faint">
                  {lasted(at / 1000, fmt)}
                  {moment.kind === "marker" &&
                    ` · ${t("reports.moments.marked")}`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {looking ? (
        <p
          className="mt-2 flex items-center gap-2 text-[13px] text-ink-muted"
          role="status"
        >
          <LoaderCircle
            className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden
          />
          {t("reports.moments.looking")}
        </p>
      ) : (
        !moments.length && (
          <p className="text-sm text-ink-muted">{t("reports.moments.none")}</p>
        )
      )}
      {moments.length > top.length && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="mt-1 inline-flex h-8 shrink-0 items-center gap-1 self-start rounded-sm text-[13px] font-semibold text-ink-muted transition-colors hover:text-ink"
        >
          {all
            ? t("reports.showLess")
            : t("reports.moments.more", {
                count: moments.length - top.length,
              })}
          <ChevronDown
            className={cn("size-3.5 transition-transform", all && "rotate-180")}
            aria-hidden
          />
        </button>
      )}
    </div>
  );

  if (!curve)
    return (
      <div className="rounded-lg bg-surface p-5">
        {(moments.length > 0 || looking) && found}
        <p
          className={cn(
            "text-sm text-ink-muted",
            (moments.length > 0 || looking) && "mt-4",
          )}
        >
          {t(counted ? "reports.audience.none" : "reports.figure.none")}
        </p>
      </div>
    );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_13.5rem] gap-6 rounded-lg bg-surface p-5">
      <AudienceChart
        curve={curve}
        dots={dots}
        picked={id}
        place={place}
        onPlace={(at) => pick(at)}
        onPick={(one) => {
          const moment = moments.find((other) => other.id === one)!;
          pick(placeOf(curve, moment.t), moment);
        }}
        onWatch={watch}
        playback={replay ? playback : undefined}
        actions={actions}
      />
      <div className="relative">{found}</div>
    </div>
  );
});
