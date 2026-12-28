import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AlertTriangle,
  BarChart3,
  Radio,
  RefreshCw,
  Scissors,
  Share2,
} from "lucide-react";
import { NoticeLine } from "../../components/NoticeLine";
import { Button } from "../../components/ui";
import { audienceCurve, clockAt } from "../../lib/audienceCurve";
import { bestMoments, cutMoments, wasRecorded } from "../../lib/bestMoments";
import { airedSec, type EndedLive } from "../../lib/endedLive";
import { useI18n } from "../../lib/i18n";
import { runWhenIdle } from "../../lib/idle";
import { liveFigures } from "../../lib/liveFigures";
import { liveName, liveSubs } from "../../lib/lives";
import { lastMoment } from "../../lib/report";
import { reportMoments, type ReportMoment } from "../../lib/reportMoments";
import { openReportOf } from "../../lib/useAnnounceEnd";
import { cn } from "../../lib/utils";
import { ReportUnrecorded } from "../reports/ReportUnrecorded";
import { useReportDetailData } from "../reports/useReportDetailData";
import { EndedFigures } from "./EndedFigures";
import { EndedFoot } from "./EndedFoot";
import { EndedMoments } from "./EndedMoments";
import type { EndedReport as Found } from "./useEndedReport";
import { useMomentFrames } from "./useMomentFrames";

const loadCuts = () => import("../reports/BatchClipsModal");
const loadPost = () => import("../reports/ReportModals");
const CutsBox = lazy(() =>
  loadCuts().then((m) => ({ default: m.BatchClipsModal })),
);
const PostBox = lazy(() => loadPost().then((m) => ({ default: m.RecapModal })));

type Detail = Pick<
  ReturnType<typeof useReportDetailData>,
  | "data"
  | "analysis"
  | "replayIndex"
  | "checkingChat"
  | "recordingsDeleted"
  | "reload"
>;

const NO_MOMENTS: ReportMoment[] = [];

/** Reads one report. The screen is up before anyone knows which one, and a hook cannot wait. */
function ReadReport({
  id,
  onRead,
}: {
  id: string;
  onRead: (detail: Detail) => void;
}) {
  const {
    data,
    analysis,
    replayIndex,
    checkingChat,
    recordingsDeleted,
    reload,
  } = useReportDetailData(id);
  useEffect(
    () =>
      onRead({
        data,
        analysis,
        replayIndex,
        checkingChat,
        recordingsDeleted,
        reload,
      }),
    [
      onRead,
      data,
      analysis,
      replayIndex,
      checkingChat,
      recordingsDeleted,
      reload,
    ],
  );
  return null;
}

/** What the live left, and what to do with it. It fills in as the report gets ready. */
export function EndedReport({
  ended,
  found,
  slim,
  mouseOnBar,
  onAgain,
}: {
  ended: EndedLive;
  found: Found;
  slim: boolean;
  mouseOnBar: RefObject<boolean>;
  onAgain: () => void;
}) {
  const { t, tp, fmt, locale } = useI18n();
  const { live, usual } = found;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [box, setBox] = useState<"cuts" | "post" | null>(null);

  const data = detail?.data === "loading" ? null : (detail?.data ?? null);
  const analysis = data ? (detail?.analysis ?? null) : null;
  const unreadable = detail !== null && detail.data === null;
  const looking = !analysis || detail!.checkingChat;
  const replay = detail?.replayIndex?.segments.length
    ? detail.replayIndex
    : null;

  // An audience of nobody has no curve worth a look.
  const counted = (analysis?.viewers.peak ?? 0) > 0;
  const curve = useMemo(
    () =>
      data && counted
        ? audienceCurve({
            startedAt: data.meta.startedAt,
            endedAt: lastMoment(data),
            samples: data.viewerSamples,
            jumps: data.clockJumps,
          })
        : null,
    [data, counted],
  );
  const spanMs = airedSec(ended) * 1000;
  const highlights = analysis?.highlights;
  const { best, cuttable } = useMemo(() => {
    if (looking || !data || !highlights) return { best: null, cuttable: false };
    const all = reportMoments(
      {
        highlights,
        markers: data.markers,
        peak: curve && {
          t: clockAt(curve, curve.peakAt),
          viewers: curve.peak,
        },
      },
      { t, fmt },
    );
    const recorded = replay
      ? all.filter((moment) => wasRecorded(moment, replay))
      : NO_MOMENTS;
    return {
      best: bestMoments(recorded.length > 0 ? recorded : all, {
        startedAt: data.meta.startedAt,
        spanMs,
      }),
      cuttable: recorded.length > 0,
    };
  }, [looking, data, highlights, curve, replay, spanMs, t, fmt]);
  const frames = useMomentFrames(
    live?.id,
    cuttable && best ? best : NO_MOMENTS,
    replay,
  );
  const chosen = best?.filter(({ id }) => !left.has(id)) ?? NO_MOMENTS;

  const analyzed = analysis !== null;
  useEffect(() => {
    if (analyzed)
      return runWhenIdle(() => {
        void loadPost();
        if (cuttable) void loadCuts();
      });
  }, [analyzed, cuttable]);

  const numbers = liveFigures(
    {
      peak: live?.viewers?.peak,
      avg: live?.viewers?.avg,
      chat: live?.chat,
      // Which followers these are is only known with the whole report.
      followers: analysis
        ? analysis.byChannel.followersGained
        : unreadable
          ? live?.followersGained
          : null,
      onlyNewFollowers: analysis ? !analysis.byChannel.followersNet : false,
      subs: live && (analysis || unreadable) ? liveSubs(live) : undefined,
    },
    { t, tp, fmt },
    usual,
  );
  const figures = [
    numbers.peak,
    numbers.avg,
    numbers.chat,
    numbers.followers ?? numbers.subs,
  ].filter((figure) => figure !== null);

  const failed = found.late || unreadable;
  const gap = slim ? "mt-4" : "mt-6";
  const body = (): ReactNode => {
    if (failed)
      return (
        <NoticeLine
          tone="warn"
          icon={AlertTriangle}
          title={t(
            unreadable ? "reports.detail.error.read" : "golive.ended.late",
          )}
          actions={
            <Button
              variant="ghost"
              size="sm"
              onClick={unreadable ? detail.reload : found.retry}
            >
              <RefreshCw className="size-4" /> {t("golive.error.retry")}
            </Button>
          }
          className={gap}
        />
      );
    if (!data) return <Waiting slim={slim} className={gap} />;
    if (!curve && best?.length === 0)
      return figures.length === 0 ? (
        <p className={cn("text-sm text-ink-muted", gap)}>
          {t("reports.figure.none")}
        </p>
      ) : null;
    return (
      <div className={gap}>
        <EndedMoments
          moments={best}
          curve={curve}
          startedAt={data.meta.startedAt}
          spanMs={spanMs}
          cuts={
            cuttable
              ? {
                  left,
                  frames,
                  onToggle: (id) => {
                    const next = new Set(left);
                    if (!next.delete(id)) next.add(id);
                    setLeft(next);
                  },
                }
              : undefined
          }
          slim={slim}
        />
      </div>
    );
  };

  const main = {
    variant: "primary",
    size: "lg",
    className: slim ? "px-5" : "px-6",
  } as const;
  /** As tall as the main one. */
  const beside = cn("h-14 text-base", slim ? "px-3" : "px-4");
  const post = {
    disabled: !analysis,
    onClick: () => setBox("post"),
    children: (
      <>
        <Share2 className="size-[18px]" /> {t("golive.ended.post")}
      </>
    ),
  };
  const searching =
    !failed && best === null && (ended.recorded || replay !== null);
  return (
    <>
      {live && <ReadReport key={live.id} id={live.id} onRead={setDetail} />}
      {(live || !failed) && (
        <EndedFigures figures={live ? figures : null} slim={slim} />
      )}
      {body()}
      {data && !replay && (
        <div className={slim ? "mt-2.5" : "mt-4"}>
          <ReportUnrecorded
            state={
              detail!.recordingsDeleted
                ? "deleted"
                : data.recordings.length > 0
                  ? "empty"
                  : "missing"
            }
            reason={data.unrecordedReason}
          />
        </div>
      )}
      <EndedFoot slim={slim} mouseOnBar={mouseOnBar}>
        {searching ? (
          <Button {...main} loading aria-live="polite">
            {t("golive.ended.looking")}
          </Button>
        ) : cuttable ? (
          <Button
            {...main}
            disabled={chosen.length === 0}
            onClick={() => setBox("cuts")}
          >
            <Scissors className="size-5" />
            {chosen.length > 0
              ? tp("golive.ended.cut", chosen.length)
              : t("golive.ended.cut.none")}
          </Button>
        ) : (
          !failed && <Button {...main} {...post} />
        )}
        {(searching || cuttable) && (
          <Button variant="outline" className={beside} {...post} />
        )}
        <Button
          variant="ghost"
          className={beside}
          onClick={() => void openReportOf(ended, t)}
        >
          <BarChart3 className="size-[18px]" /> {t("golive.ended.report")}
        </Button>
        <Button
          variant="ghost"
          className={cn(beside, "ml-auto")}
          onClick={onAgain}
        >
          <Radio className="size-[18px]" /> {t("golive.ended.again")}
        </Button>
      </EndedFoot>
      <Suspense>
        {box === "cuts" && replay && (
          <CutsBox
            moments={cutMoments(chosen, replay)}
            replayIndex={replay}
            title={liveName(live, ended.airedAt, Date.now(), { t, locale })}
            onClose={() => setBox(null)}
          />
        )}
        {box === "post" && data && analysis && (
          <PostBox
            data={data}
            analysis={analysis}
            onClose={() => setBox(null)}
          />
        )}
      </Suspense>
    </>
  );
}

const Waiting = ({ slim, className }: { slim: boolean; className: string }) => (
  <div
    className={cn(
      "animate-pulse rounded-lg bg-surface",
      slim ? "h-64" : "h-[340px]",
      className,
    )}
    aria-hidden
  />
);
