import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Headphones,
  Pause,
  Play,
  Power,
  SkipForward,
  SlidersHorizontal,
  Undo2,
  Volume2,
  X,
} from "lucide-react";
import { Button, Toggle } from "../../components/ui";
import { Select } from "../../components/Select";
import { Slider } from "../../components/Slider";
import { useI18n } from "../../lib/i18n";
import type { PlatformFilter } from "../../lib/chatQuestions";
import { act, useQuestions } from "./questionSession";

interface AudioProps {
  filter?: PlatformFilter;
  onSettings: () => void;
}

export function VoiceSettings({ filter, onSettings }: AudioProps) {
  const { t, locale } = useI18n();
  const state = useQuestions((s) => s.listening);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState(state.sink);
  const [auto, setAuto] = useState(false);
  const [denied, setDenied] = useState(false);
  const [revision, setRevision] = useState(0);
  async function revealOutputs() {
    try {
      const media = navigator.mediaDevices as MediaDevices & {
        selectAudioOutput?: () => Promise<MediaDeviceInfo>;
      };
      if (media.selectAudioOutput) {
        const output = await media.selectAudioOutput();
        setDevice(output.deviceId);
      } else {
        const stream = await media.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
      setDenied(false);
      setRevision((r) => r + 1);
    } catch {
      setDenied(true);
    }
  }
  useEffect(() => {
    if (
      !navigator.mediaDevices?.enumerateDevices ||
      !("setSinkId" in HTMLMediaElement.prototype)
    )
      return;
    let active = true;
    const refresh = () => {
      void navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (!active) return;
          const outputs = list.filter(
            (d) =>
              d.kind === "audiooutput" &&
              d.deviceId &&
              d.deviceId !== "default" &&
              d.deviceId !== "communications",
          );
          setDevices(outputs);
          if (outputs.length) act({ type: "outputs" });
        })
        .catch(() => {});
    };
    refresh();
    navigator.mediaDevices.addEventListener("devicechange", refresh);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener("devicechange", refresh);
    };
  }, [revision]);
  const outputs = [
    { value: "default", label: t("questions.default") },
    ...devices.map((d, i) => ({
      value: d.deviceId,
      label: d.label || t("questions.outputN", { n: i + 1 }),
    })),
  ];
  const current = state.enabled ? state.sink : device;

  const selected = outputs.some((o) => o.value === current);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-border-soft p-2">
        <Button
          size="sm"
          variant="ghost"
          className="w-9 px-0"
          title={t("questions.back")}
          onClick={onSettings}
        >
          <ArrowLeft className="size-5" />
        </Button>
        <h3 className="font-display text-base font-extrabold">
          {t("questions.listen")}
        </h3>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm">
        <div className="space-y-2">
          <p className="text-ink-muted">{t("questions.private")}</p>
          <Select
            aria-label={t("questions.output")}
            value={current || "choose"}
            disabled={state.enabled}
            options={[
              { value: "choose", label: t("questions.output") },
              ...outputs,
              ...(!selected && state.enabled
                ? [{ value: current, label: t("questions.active") }]
                : []),
            ]}
            onChange={(key) => setDevice(key === "choose" ? "" : key)}
          />
          {!state.enabled &&
            navigator.mediaDevices &&
            "setSinkId" in HTMLMediaElement.prototype && (
              <details className="text-ink-muted">
                <summary className="cursor-pointer py-1">
                  {t("questions.moreOutputs")}
                </summary>
                <p className="mb-2">{t("questions.permission")}</p>
                <Button size="sm" onClick={() => void revealOutputs()}>
                  {t("questions.list")}
                </Button>
                {denied && <p role="alert">{t("questions.denied")}</p>}
              </details>
            )}
        </div>
        <div>
          <label className="flex cursor-pointer items-center justify-between gap-3 font-bold">
            {t("questions.auto")}
            <Toggle
              label={t("questions.auto")}
              checked={state.enabled ? state.auto : auto}
              onChange={(value) =>
                state.enabled
                  ? act({ type: "auto", value, filter })
                  : setAuto(value)
              }
            />
          </label>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            {t("questions.rule")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Volume2 className="size-4" />
          <Slider
            className="flex-1"
            aria-label={t("questions.volume")}
            value={Math.round(state.volume * 100)}
            min={0}
            max={100}
            suffix="%"
            onChange={(v) => act({ type: "volume", value: v / 100 })}
          />
        </div>
      </div>
      <div className="flex shrink-0 gap-2 border-t border-border-soft p-2">
        {state.enabled ? (
          <>
            <Button
              className="flex-1"
              variant="ghost"
              onClick={() => {
                act({ type: "stop" });
                onSettings();
              }}
            >
              <Power className="size-4" />
              {t("questions.stop")}
            </Button>
            <Button variant="primary" className="flex-1" onClick={onSettings}>
              {t("questions.back")}
            </Button>
          </>
        ) : (
          <Button
            className="w-full"
            variant="primary"
            disabled={!selected}
            onClick={() => {
              act({ type: "enable", sink: device, locale, filter, auto });
              onSettings();
            }}
          >
            <Headphones className="size-4" />
            {t("questions.enable")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function QuestionAudio({ filter, onSettings }: AudioProps) {
  const { t } = useI18n();
  const { listening: state, undo } = useQuestions();
  const paused = state.phase === "paused";
  return (
    <div className="shrink-0 border-t border-border bg-surface-2/70">
      {state.problem && (
        <p className="px-3 pt-2 text-sm text-warn" role="alert">
          {t(`questions.problem.${state.problem}`)}
        </p>
      )}
      {state.current && (
        <div className="flex items-center gap-1 border-b border-border-soft py-1.5 pr-2 pl-3">
          <div className="min-w-0 flex-1" role="status" aria-live="polite">
            <div className="flex flex-wrap gap-x-2 text-xs font-bold text-brass-text">
              <span>{t(`questions.${state.phase}`)}</span>
              {state.queued > 0 && (
                <span>{t("questions.queued", { n: state.queued })}</span>
              )}
            </div>
            <p
              className="line-clamp-2 min-h-10 text-sm wrap-anywhere"
              title={state.current.text}
            >
              {state.current.text}
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            className="size-9 px-0"
            title={t(paused ? "questions.resume" : "questions.pause")}
            disabled={state.phase === "loading"}
            onClick={() => act({ type: "toggle" })}
          >
            {paused ? (
              <Play className="size-4" />
            ) : (
              <Pause className="size-4" />
            )}
          </Button>
          <Button
            size="sm"
            className="size-9 px-0"
            title={t("questions.skip")}
            onClick={() => act({ type: "skip" })}
          >
            <SkipForward className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={state.queued ? "size-8 px-0" : "invisible size-8 px-0"}
            title={t("questions.clear")}
            onClick={() => act({ type: "clear" })}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}
      <div className="flex items-center gap-1 px-2 py-1.5">
        <Button
          size="sm"
          variant="ghost"
          className="px-2 font-bold"
          title={t("questions.listen")}
          onClick={onSettings}
        >
          <Headphones className="size-4 text-brass-text" />
          {t(state.enabled ? "questions.headphones" : "questions.enable")}
          {state.enabled && (
            <SlidersHorizontal className="size-3.5 text-ink-muted" />
          )}
        </Button>
        {state.enabled && (
          <label
            className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold"
            title={t("questions.auto")}
          >
            {t("questions.autoShort")}
            <Toggle
              checked={state.auto}
              label={t("questions.auto")}
              onChange={(value) => act({ type: "auto", value, filter })}
            />
          </label>
        )}
        <div className="flex-1" />
        {undo.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="px-2"
            title={t("questions.undo")}
            aria-label={t("questions.undo")}
            onClick={() => act({ type: "restore" })}
          >
            <Undo2 className="size-4" />
            {!state.enabled && t("questions.undo")}
          </Button>
        )}
        {state.enabled && (
          <Button
            size="sm"
            variant="ghost"
            className="size-8 px-0"
            title={t("questions.stop")}
            onClick={() => act({ type: "stop" })}
          >
            <Power className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
