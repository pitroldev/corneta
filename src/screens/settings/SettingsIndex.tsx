import * as RTabs from "@radix-ui/react-tabs";
import {
  Clapperboard,
  HardDrive,
  Keyboard,
  Languages,
  MonitorCog,
  Plug,
  Shield,
  Smartphone,
} from "lucide-react";
import type { ComponentType } from "react";
import { useProtectionCount } from "../../components/Protections";
import { useDeckStatus } from "../../components/deck/pairing";
import { useT } from "../../lib/i18n";
import { TOPIC_NAMES } from "../../lib/settingsLines";
import {
  OBS_STATES,
  phoneState,
  recordingState,
  type TopicState,
} from "../../lib/settingsState";
import { SETTINGS_TOPICS, type SettingsTopic } from "../../lib/settingsTopics";
import { useStore } from "../../lib/store";
import { useCameraStatus } from "../../lib/useCameraStatus";
import { cn } from "../../lib/utils";
import { useObsState } from "./useObsState";

export const TOPIC_ICONS: Record<SettingsTopic, typeof Plug> = {
  recording: Clapperboard,
  protections: Shield,
  obs: Plug,
  shortcuts: Keyboard,
  phone: Smartphone,
  desktop: MonitorCog,
  language: Languages,
  data: HardDrive,
};

const TONES: Record<TopicState["tone"], string> = {
  ok: "text-ok",
  off: "text-ink-faint",
  warn: "text-warn",
  bad: "text-bad",
};

function StateText({
  tone,
  children,
}: {
  tone: TopicState["tone"];
  children: string;
}) {
  return (
    <span className={cn("text-xs font-semibold", TONES[tone])}>{children}</span>
  );
}

function Stand({ state }: { state: TopicState }) {
  const t = useT();
  return <StateText tone={state.tone}>{t(state.text)}</StateText>;
}

function Recording() {
  const recordVideo = useStore((s) => s.config!.settings.recordVideo);
  const recordChat = useStore((s) => s.config!.settings.recordChat);
  return <Stand state={recordingState({ recordVideo, recordChat })} />;
}

function Protections() {
  const { on, label } = useProtectionCount();
  return <StateText tone={on ? "ok" : "off"}>{label}</StateText>;
}

function Obs() {
  return <Stand state={OBS_STATES[useObsState()]} />;
}

function Phone() {
  const { deckEnabled, phoneCameraEnabled } = useStore(
    (s) => s.config!.settings,
  );
  const panel = { on: deckEnabled, status: useDeckStatus() };
  const camera = { on: phoneCameraEnabled, status: useCameraStatus() };
  return <Stand state={phoneState(panel, camera)} />;
}

const STATES: Partial<Record<SettingsTopic, ComponentType>> = {
  recording: Recording,
  protections: Protections,
  obs: Obs,
  phone: Phone,
};

/** The topics, each with how it stands; during a search, the ones without an answer fade. */
export function SettingsIndex({
  picked,
  found,
}: {
  picked: SettingsTopic | null;
  found: ReadonlySet<SettingsTopic> | null;
}) {
  const t = useT();
  return (
    <RTabs.List
      aria-label={t("settings.header.title")}
      className="sticky top-0 flex flex-col gap-1"
    >
      {SETTINGS_TOPICS.map((topic) => {
        const Icon = TOPIC_ICONS[topic];
        const State = STATES[topic];
        const on = topic === picked;
        return (
          <RTabs.Trigger
            key={topic}
            value={topic}
            className={cn(
              "flex h-12 items-center gap-2.5 rounded-md px-3 text-left transition",
              on
                ? "bg-surface-3 text-ink"
                : "text-ink-muted hover:bg-surface-2 hover:text-ink",
              found && !found.has(topic) && "opacity-40",
            )}
          >
            <Icon
              aria-hidden
              className={cn("size-[18px] shrink-0", on && "text-brass")}
              strokeWidth={2.2}
            />
            <span className="flex-1 whitespace-nowrap text-sm font-semibold">
              {t(TOPIC_NAMES[topic])}
            </span>
            {State && <State />}
          </RTabs.Trigger>
        );
      })}
    </RTabs.List>
  );
}
