import { lazy, Suspense, useCallback, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, Download } from "lucide-react";
import { flushSync } from "react-dom";
import { NoticeLine } from "../../components/NoticeLine";
import type { SeekRequest } from "../../components/ReplayPlayer";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import { useI18n, type I18n } from "../../lib/i18n";
import { liveFigures, type FigureValue } from "../../lib/liveFigures";
import { livesBefore, usualLive, type UsualLive } from "../../lib/lives";
import { createPlaybackClock } from "../../lib/playbackClock";
import type { ReportAnalysis } from "../../lib/report";
import { dropCachedSummary } from "../../lib/summaryCache";
import { toast } from "../../lib/toast";
import type { LiveSummary, SessionMeta } from "../../lib/types";
import { cn, scrollIntoViewRespectingMotion } from "../../lib/utils";
import { Figure } from "./Figure";
import { ReportChannelsSection } from "./ReportChannelsSection";
import { ReportCommunitySection } from "./ReportCommunitySection";
import { ReportCompareSection } from "./ReportCompareSection";
import { ReportDownload } from "./ReportDownload";
import { ReportHeader } from "./ReportHeader";
import { ReportMoments } from "./ReportMoments";
import { ReportReplaySection } from "./ReportReplaySection";
import { ReportTechnicalSection } from "./ReportTechnicalSection";
import { ReportUnrecorded } from "./ReportUnrecorded";
import { useReportDetailData } from "./useReportDetailData";
import { useReportTimeline } from "./useReportModels";

const RecapModal = lazy(() =>
  import("./ReportModals").then((module) => ({ default: module.RecapModal })),
);

export function ReportDetail({
  session,
  lives,
  onAir,
  onPin,
  onBack,
  onDeleted,
}: {
  session: SessionMeta;
  /** Every live ever made here; null until the first read finishes. */
  lives: LiveSummary[] | null;
  /** It is still running. */
  onAir: boolean;
  onPin: (pinned: boolean) => void;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const { t, tp, fmt } = useI18n();
  const { id, startedAt } = session;
  const { live, previous, usual } = useMemo(() => {
    const earlier = livesBefore(lives ?? [], startedAt);
    return {
      live: lives?.find((one) => one.id === id),
      previous: earlier[0],
      usual: usualLive(earlier),
    };
  }, [lives, id, startedAt]);
  const [now] = useState(() => Date.now());
  const [recapOpen, setRecapOpen] = useState(false);
  const detail = useReportDetailData(id);
  const { analysis } = detail;
  const data = detail.data === "loading" ? null : detail.data;
  const replay = detail.replayIndex?.segments.length
    ? detail.replayIndex
    : null;

  const [clock] = useState(createPlaybackClock);
  const [seek, setSeek] = useState<SeekRequest | null>(null);
  const seekTo = useCallback(
    (epoch: number) =>
      setSeek((current) => ({ epoch, nonce: (current?.nonce ?? 0) + 1 })),
    [],
  );
  const [watching, setWatching] = useState(false);
  const video = useRef<HTMLElement>(null);
  const watch = useCallback(
    (epoch: number) => {
      // The section has to be open to be scrolled to.
      flushSync(() => {
        seekTo(epoch);
        setWatching(true);
      });
      video.current?.querySelector("button")?.focus({ preventScroll: true });
      scrollIntoViewRespectingMotion(video.current, "start");
    },
    [seekTo],
  );
  const timeline = useReportTimeline(data, clock, replay ? watch : undefined);

  const remove = async () => {
    try {
      await api.deleteSession(id);
    } catch {
      toast.errorAction(
        t("reports.detail.delete.error"),
        t("reports.list.openFolder"),
        () => void api.openSessionsDir(),
      );
      return;
    }
    dropCachedSummary(id);
    toast.info(t("reports.detail.deleted"));
    onDeleted();
  };

  const loaded = data && analysis ? { data, analysis } : null;
  const figures = analysis ? topFigures(analysis, usual, { t, tp, fmt }) : [];
  return (
    <article
      className="relative mx-auto max-w-5xl"
      aria-busy={detail.data === "loading"}
    >
      <ReportHeader
        session={session}
        live={live}
        named={lives !== null}
        onAir={onAir}
        now={now}
        onPin={onPin}
        onBack={onBack}
        onRecap={loaded ? () => setRecapOpen(true) : undefined}
        onDelete={() => void remove()}
        download={
          loaded ? (
            <ReportDownload
              data={loaded.data}
              highlights={loaded.analysis.highlights}
              replayIndex={detail.replayIndex}
              exportReport={detail.exportReport}
            />
          ) : (
            <Button disabled>
              <Download className="size-4" aria-hidden />
              {t("reports.detail.download")}
              <ChevronDown className="size-4" aria-hidden />
            </Button>
          )
        }
      />
      {loaded ? (
        <div className="mt-6 flex flex-col gap-4">
          {figures.length > 0 && <Numbers figures={figures} />}
          <ReportMoments
            {...loaded}
            counted={figures.length > 0}
            looking={detail.checkingChat}
            replay={replay}
            playback={clock}
            onSeek={seekTo}
            onWatch={watch}
          />
          {!replay && !onAir && (
            <ReportUnrecorded
              state={
                detail.recordingsDeleted
                  ? "deleted"
                  : loaded.data.recordings.length
                    ? "empty"
                    : "missing"
              }
              reason={loaded.data.unrecordedReason}
            />
          )}
          <div className="divide-y divide-border-soft rounded-lg bg-surface">
            {replay && (
              <ReportReplaySection
                {...loaded}
                ref={video}
                open={watching}
                onToggle={() => setWatching(!watching)}
                sessionId={id}
                chat={detail.chat}
                replay={replay}
                readChatPage={detail.readChatPage}
                seek={seek}
                onPlayhead={clock.set}
                onMarkerAdded={detail.addMarker}
                onOffsetChange={detail.setOffset}
                onRecordingsDeleted={detail.clearRecordings}
              />
            )}
            <ReportCommunitySection
              {...loaded}
              chatSaved={session.hasChat ?? false}
              timeline={timeline}
            />
            <ReportChannelsSection {...loaded} timeline={timeline} />
            <ReportCompareSection
              meta={loaded.data.meta}
              analysis={loaded.analysis}
              usual={usual}
              previous={previous}
              now={now}
            />
            <ReportTechnicalSection {...loaded} timeline={timeline} />
          </div>
          {recapOpen && (
            <Suspense fallback={null}>
              <RecapModal {...loaded} onClose={() => setRecapOpen(false)} />
            </Suspense>
          )}
        </div>
      ) : detail.data === "loading" ? (
        <Loading />
      ) : (
        <NoticeLine
          tone="bad"
          icon={AlertTriangle}
          title={`${t("reports.detail.error.title")}.`}
          className="mt-6"
          actions={
            <Button size="sm" onClick={detail.reload}>
              {t("reports.error.retry")}
            </Button>
          }
        >
          {t("reports.detail.error.body")}
        </NoticeLine>
      )}
    </article>
  );
}

/** The numbers on top of the report, each of them told only there. */
function topFigures(
  { viewers, chat, alerts, byChannel }: ReportAnalysis,
  usual: UsualLive,
  i18n: Pick<I18n, "t" | "tp" | "fmt">,
): FigureValue[] {
  const numbers = liveFigures(
    {
      peak: viewers.hasData ? viewers.peak : null,
      avg: viewers.hasData ? viewers.avg : null,
      chat: chat.total,
      followers: byChannel.followersGained,
      onlyNewFollowers: !byChannel.followersNet,
      subs: alerts.subs,
    },
    i18n,
    usual,
  );
  return [
    numbers.peak,
    numbers.avg,
    numbers.followers,
    numbers.subs,
    numbers.chat,
  ].filter((figure) => figure !== null);
}

const Numbers = ({ figures }: { figures: FigureValue[] }) => (
  <div
    className={cn(
      "flex flex-wrap gap-x-12 gap-y-4 rounded-lg bg-surface px-6 py-4",
      figures.length > 3 && "justify-between gap-x-6",
    )}
  >
    {figures.map((figure) => (
      <Figure key={figure.label} {...figure} />
    ))}
  </div>
);

function Loading() {
  const { t } = useI18n();
  return (
    <>
      <span className="sr-only" role="status">
        {t("reports.detail.loading")}
      </span>
      <div
        className="mt-6 flex animate-pulse flex-col gap-4 motion-reduce:animate-none"
        aria-hidden
      >
        <div className="h-[83px] rounded-lg bg-surface" />
        <div className="h-[350px] rounded-lg bg-surface" />
        <div className="h-[168px] rounded-lg bg-surface" />
      </div>
    </>
  );
}
