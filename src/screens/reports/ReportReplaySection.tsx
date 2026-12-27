import { memo, type ReactNode } from "react";
import { Play, Video } from "lucide-react";
import {
  ReplayPlayer,
  type ReplayTick,
  type SeekRequest,
} from "../../components/ReplayPlayer";
import { Button } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import type { SessionData, SessionMarker } from "../../lib/types";
import { StorySectionHeading } from "./ReportPrimitives";
import { unrecordedCause } from "./reportUtils";
import type { ReplayState } from "./useReportModels";
import type { ChatPage } from "../../lib/replayChatPage";

type ReplayView = ReplayState | "deleted";

const UNAVAILABLE_COPY = {
  empty: {
    title: "reports.story.replay.emptyTitle",
    body: "reports.story.replay.emptyBody",
  },
  deleted: {
    title: "reports.story.replay.deletedTitle",
    body: "reports.story.replay.deletedBody",
  },
} as const;

const UNRECORDED_COPY = {
  off: {
    body: "reports.story.replay.missingBody",
    action: "reports.story.replay.turnOn",
  },
  on: { body: "reports.story.replay.missingOnBody", action: null },
  disk: {
    body: "reports.story.replay.missingDiskBody",
    action: "reports.story.replay.openSettings",
  },
  folder: {
    body: "reports.story.replay.missingFolderBody",
    action: "reports.story.replay.openSettings",
  },
  failed: {
    body: "reports.story.replay.missingFailedBody",
    action: "reports.story.replay.openSettings",
  },
} as const;

export const ReportReplaySection = memo(function ReportReplaySection({
  state,
  data,
  sessionId,
  chat,
  replayIndex,
  readChatPage,
  ticks,
  seek,
  onPlayhead,
  onMarkerAdded,
  onOffsetChange,
  onRecordingsDeleted,
  recordingsDeleted,
}: {
  state: ReplayState;
  recordingsDeleted: boolean;
  data: SessionData;
  sessionId: string;
  chat: ChatPage;
  replayIndex: import("../../lib/replay").ReplayIndex | null;
  readChatPage: (epoch: number) => Promise<ChatPage>;
  ticks: ReplayTick[];
  seek: SeekRequest | null;
  onPlayhead: (timestamp: number | null) => void;
  onMarkerAdded: (marker: SessionMarker) => void;
  onOffsetChange: (offsetMs: number) => void;
  onRecordingsDeleted: () => void;
}) {
  const t = useI18n().t;
  // Only this visit's deletion flag distinguishes a removed recording from a session that never recorded.
  const view: ReplayView =
    state === "missing" && recordingsDeleted ? "deleted" : state;
  // A replay without segments has nothing to play either.
  const unavailable =
    UNAVAILABLE_COPY[view === "deleted" ? "deleted" : "empty"];
  const descriptionKey =
    view === "ready"
      ? "reports.story.replay.desc"
      : view === "empty"
        ? "reports.story.replay.emptyDesc"
        : "reports.story.replay.missingDesc";

  return (
    <section className="mt-12" aria-labelledby="report-replay-heading">
      <StorySectionHeading
        id="report-replay-heading"
        icon={Play}
        title={t("reports.story.replay.title")}
        description={t(descriptionKey)}
      />
      {view === "ready" && replayIndex ? (
        <div className="mt-5 overflow-hidden rounded-xl bg-night pop [&>h3]:sr-only [&>div]:mb-0">
          <ReplayPlayer
            data={data}
            sessionId={sessionId}
            initialChatPage={chat}
            idx={replayIndex}
            readChatPage={readChatPage}
            ticks={ticks}
            seek={seek}
            onPlayhead={onPlayhead}
            onMarkerAdded={onMarkerAdded}
            onOffsetChange={onOffsetChange}
            onRecordingsDeleted={onRecordingsDeleted}
          />
        </div>
      ) : view === "missing" ? (
        <Unrecorded reason={data.unrecordedReason} />
      ) : (
        <ReplayUnavailable
          title={t(unavailable.title)}
          body={t(unavailable.body)}
        />
      )}
    </section>
  );
});

function Unrecorded({ reason }: { reason?: string }) {
  const t = useI18n().t;
  const recordsNow = useStore((s) => s.config?.settings.recordVideo ?? false);
  const setSettingsTab = useStore((s) => s.setSettingsTab);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const copy = UNRECORDED_COPY[unrecordedCause(reason, recordsNow)];
  const openRecordingSettings = () => {
    setSettingsTab("general");
    requestNavigate("settings");
  };
  return (
    <ReplayUnavailable
      title={t("reports.story.replay.missingTitle")}
      body={t(copy.body)}
    >
      {copy.action ? (
        <Button
          variant="primary"
          size="sm"
          className="mt-3"
          onClick={openRecordingSettings}
        >
          <Video className="size-4" /> {t(copy.action)}
        </Button>
      ) : null}
    </ReplayUnavailable>
  );
}

function ReplayUnavailable({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="mt-5 flex items-center gap-4 rounded-xl border-2 border-dashed border-border bg-surface-2 p-5 text-sm text-ink-muted">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-surface-3 text-ink-faint">
        <Play className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base text-ink">{title}</h3>
        <p className="mt-1">{body}</p>
        {children}
      </div>
    </div>
  );
}
