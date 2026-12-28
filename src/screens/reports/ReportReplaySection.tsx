import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { Scissors } from "lucide-react";
import { ReplayPlayer, type SeekRequest } from "../../components/ReplayPlayer";
import { Button } from "../../components/ui";
import { collectMoments, type Moment } from "../../lib/export/moments";
import { useI18n } from "../../lib/i18n";
import { lasted } from "../../lib/liveDays";
import { liveName } from "../../lib/lives";
import type { ReplayIndex } from "../../lib/replay";
import type { ChatPage } from "../../lib/replayChatPage";
import type { ReportAnalysis } from "../../lib/report";
import type { LiveSummary, SessionData, SessionMarker } from "../../lib/types";
import { requestCut, useCutRequest } from "./cuts/request";
import { useRecordingBack } from "./deleteLive";
import { ReportFold } from "./ReportFold";

const CutScreen = lazy(() =>
  import("./cuts/CutScreen").then((module) => ({ default: module.CutScreen })),
);
const BatchClipsModal = lazy(() =>
  import("./BatchClipsModal").then((module) => ({
    default: module.BatchClipsModal,
  })),
);

interface ReplayProps {
  data: SessionData;
  analysis: ReportAnalysis;
  sessionId: string;
  /** Without it the live goes by its date. */
  live?: LiveSummary;
  chat: ChatPage;
  /** With at least one recorded segment. */
  replay: ReplayIndex;
  readChatPage: (epoch: number) => Promise<ChatPage>;
  seek: SeekRequest | null;
  onPlayhead: (epoch: number | null) => void;
  onMarkerAdded: (marker: SessionMarker) => void;
  onOffsetChange: (offsetMs: number) => void;
  /** Deletes the recording. */
  onDelete: () => Promise<void>;
}

export function ReportReplaySection({
  open,
  onToggle,
  ref,
  ...replay
}: ReplayProps & {
  open: boolean;
  onToggle: () => void;
  ref: Ref<HTMLElement>;
}) {
  const { t, fmt } = useI18n();
  const request = useCutRequest((s) => s.request);
  // The player of a recording that was gone does not look for it again by itself.
  const cameBack = useRecordingBack((times) => times[replay.sessionId]);
  useEffect(() => () => requestCut(null), []);
  return (
    <>
      <ReportFold
        title={t("reports.replay.title")}
        fact={t(
          replay.chat.total > 0
            ? "reports.replay.withChat"
            : "reports.replay.length",
          { dur: lasted(replay.replay.totalMs / 1000, fmt) },
        )}
        open={open}
        onToggle={onToggle}
        ref={ref}
      >
        <Replay key={cameBack} {...replay} />
      </ReportFold>
      {request && (
        <Suspense fallback={null}>
          <CutScreen
            request={request}
            data={replay.data}
            sessionId={replay.sessionId}
            replay={replay.replay}
            onOffsetChange={replay.onOffsetChange}
            onClose={() => requestCut(null)}
          />
        </Suspense>
      )}
    </>
  );
}

function Replay({
  data,
  analysis,
  sessionId,
  live,
  chat,
  replay,
  readChatPage,
  seek,
  onPlayhead,
  onMarkerAdded,
  onOffsetChange,
  onDelete,
}: ReplayProps) {
  const { t, locale } = useI18n();
  // The chart follows the video only while there is one on the screen.
  useEffect(() => () => onPlayhead(null), [onPlayhead]);
  const ticks = useMemo(
    () => [
      ...analysis.events
        .filter(({ kind }) => kind === "error" || kind === "reconnect")
        .map(({ t, kind, label }) => ({
          t,
          color: kind === "error" ? "#ef4444" : "#f97316",
          label,
        })),
      ...data.markers.map(({ t, label }) => ({ t, color: "#e0b040", label })),
    ],
    [analysis.events, data.markers],
  );
  const { moments } = useMemo(
    () => collectMoments(data, analysis.highlights, replay),
    [data, analysis.highlights, replay],
  );
  // The selection points at positions of this list, so it stays as it was when the dialog opened.
  const [cutting, setCutting] = useState<readonly Moment[] | null>(null);
  const player = useRef<HTMLDivElement>(null);
  const cutSeveral = () => {
    // The dialog plays the recording as well.
    player.current?.querySelector("video")?.pause();
    setCutting(moments);
  };

  return (
    <>
      <div
        ref={player}
        className="overflow-hidden rounded-xl [&>h3]:sr-only [&>div]:mb-0"
      >
        <ReplayPlayer
          data={data}
          sessionId={sessionId}
          initialChatPage={chat}
          idx={replay}
          readChatPage={readChatPage}
          ticks={ticks}
          seek={seek}
          onPlayhead={onPlayhead}
          onMarkerAdded={onMarkerAdded}
          onCut={(ms) => requestCut({ ms })}
          onOffsetChange={onOffsetChange}
          onDelete={onDelete}
        />
      </div>
      <div className="mt-4 flex items-start justify-between gap-6">
        <p className="max-w-lg text-[13px] text-pretty text-ink-muted">
          {t("reports.replay.hint")}
        </p>
        {moments.length > 0 && (
          <Button className="shrink-0" onClick={cutSeveral}>
            <Scissors className="size-4" aria-hidden />
            {t("cut.several.action")}
          </Button>
        )}
      </div>
      {cutting && (
        <Suspense fallback={null}>
          <BatchClipsModal
            moments={cutting}
            replayIndex={replay}
            title={liveName(live, data.meta.startedAt, Date.now(), {
              t,
              locale,
            })}
            start="suggested"
            onClose={() => setCutting(null)}
          />
        </Suspense>
      )}
    </>
  );
}
