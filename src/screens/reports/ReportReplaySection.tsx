import { lazy, Suspense, useEffect, useMemo, useState, type Ref } from "react";
import { Film } from "lucide-react";
import { ReplayPlayer, type SeekRequest } from "../../components/ReplayPlayer";
import { Button } from "../../components/ui";
import { collectMoments, type Moment } from "../../lib/export/moments";
import { useI18n } from "../../lib/i18n";
import { lasted } from "../../lib/liveDays";
import type { ReplayIndex } from "../../lib/replay";
import type { ChatPage } from "../../lib/replayChatPage";
import type { ReportAnalysis } from "../../lib/report";
import type { SessionData, SessionMarker } from "../../lib/types";
import { ReportFold } from "./ReportFold";

const BatchClipsModal = lazy(() =>
  import("./BatchClipsModal").then((module) => ({
    default: module.BatchClipsModal,
  })),
);

interface ReplayProps {
  data: SessionData;
  analysis: ReportAnalysis;
  sessionId: string;
  chat: ChatPage;
  /** With at least one recorded segment. */
  replay: ReplayIndex;
  readChatPage: (epoch: number) => Promise<ChatPage>;
  seek: SeekRequest | null;
  onPlayhead: (epoch: number | null) => void;
  onMarkerAdded: (marker: SessionMarker) => void;
  onOffsetChange: (offsetMs: number) => void;
  onRecordingsDeleted: () => void;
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
  return (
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
      <Replay {...replay} />
    </ReportFold>
  );
}

function Replay({
  data,
  analysis,
  sessionId,
  chat,
  replay,
  readChatPage,
  seek,
  onPlayhead,
  onMarkerAdded,
  onOffsetChange,
  onRecordingsDeleted,
}: ReplayProps) {
  const { t } = useI18n();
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

  return (
    <>
      <div className="overflow-hidden rounded-xl [&>h3]:sr-only [&>div]:mb-0">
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
          onOffsetChange={onOffsetChange}
          onRecordingsDeleted={onRecordingsDeleted}
        />
      </div>
      <div className="mt-4 flex items-start justify-between gap-6">
        <p className="max-w-lg text-[13px] text-pretty text-ink-muted">
          {t("reports.replay.hint")}
        </p>
        {moments.length > 0 && (
          <Button
            className="shrink-0"
            title={t("reports.clips.action.hint")}
            onClick={() => setCutting(moments)}
          >
            <Film className="size-4" aria-hidden />
            {t("reports.clips.action")}
          </Button>
        )}
      </div>
      {cutting && (
        <Suspense fallback={null}>
          <BatchClipsModal
            moments={cutting}
            replayIndex={replay}
            onClose={() => setCutting(null)}
          />
        </Suspense>
      )}
    </>
  );
}
