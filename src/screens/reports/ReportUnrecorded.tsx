import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { unrecordedCause } from "./reportUtils";

const CAUSE = {
  off: "reports.replay.missing",
  on: "reports.replay.missing.on",
  disk: "reports.replay.missing.disk",
  folder: "reports.replay.missing.folder",
  failed: "reports.replay.missing.failed",
} as const;

/** Why there is no video of this live, and how to have one of the next. */
export function ReportUnrecorded({
  state,
  reason,
}: {
  state: "missing" | "empty" | "deleted";
  /** What the recorder said when it could not start. */
  reason?: string;
}) {
  const { t, fmt } = useI18n();
  const recording = useStore((s) => s.config?.settings.recordVideo ?? false);
  const keepGb = useStore((s) => s.config?.settings.recordVideoKeepGb ?? 0);
  const setSettings = useStore((s) => s.setSettings);
  const openSettingsTopic = useStore((s) => s.openSettingsTopic);
  const requestNavigate = useStore((s) => s.requestNavigate);
  /** The answer to the button stays with it, instead of turning into the reason of the past. */
  const [turnedOn, setTurnedOn] = useState(false);
  const cause = unrecordedCause(reason, recording && !turnedOn);
  const record = (recordVideo: boolean) => {
    setSettings({ recordVideo });
    setTurnedOn(recordVideo);
  };

  return (
    <div className="flex min-h-8 items-center gap-3 text-sm text-ink-muted">
      <Play className="size-4 shrink-0 text-ink-faint" aria-hidden />
      <p className="min-w-0 flex-1 text-pretty" role="status">
        {state !== "missing"
          ? t(`reports.replay.${state}`)
          : turnedOn
            ? t("reports.replay.recording", { gb: fmt.num(keepGb) })
            : t(CAUSE[cause])}
      </p>
      {state === "missing" &&
        (cause === "off" ? (
          <Button
            size="sm"
            variant={turnedOn ? "ghost" : "subtle"}
            onClick={() => record(!turnedOn)}
          >
            {t(turnedOn ? "reports.replay.undo" : "reports.replay.record")}
          </Button>
        ) : (
          cause !== "on" && (
            <Button
              size="sm"
              onClick={() => {
                openSettingsTopic("recording");
                requestNavigate("settings");
              }}
            >
              {t("reports.replay.settings")}
            </Button>
          )
        ))}
    </div>
  );
}
