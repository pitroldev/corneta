import type { MessageKey } from "./i18n";
import { obsLights, type ObsAction } from "./obsLights";
import type {
  AppSettings,
  DeckStatus,
  EncoderApp,
  ObsCheck,
  ObsEnvironment,
} from "./types";

/** How a topic of Settings stands, in one or two words. */
export interface TopicState {
  text: MessageKey;
  tone: "ok" | "off" | "warn" | "bad";
}

export function recordingState({
  recordVideo,
  recordChat,
}: Pick<AppSettings, "recordVideo" | "recordChat">): TopicState {
  if (recordVideo) return { text: "settings.record.state.on", tone: "ok" };
  return recordChat
    ? { text: "settings.record.state.chat", tone: "ok" }
    : { text: "settings.record.state.off", tone: "off" };
}

export function phoneState(
  enabled: boolean,
  status: DeckStatus | null,
): TopicState {
  if (!enabled) return { text: "settings.deck.state.off", tone: "off" };
  if (status?.error) return { text: "settings.deck.state.error", tone: "bad" };
  if (!status?.running)
    return { text: "settings.deck.state.starting", tone: "off" };
  return status.address
    ? { text: "settings.deck.state.on", tone: "ok" }
    : { text: "settings.deck.state.noNetwork", tone: "warn" };
}

export type ObsState =
  "connected" | "checking" | "noSignal" | "byHand" | "toPaste" | ObsAction;

/** Where the program that sends the picture stands. */
export function obsState({
  app,
  byHand,
  env,
  obs,
  onAir,
  ingestLive,
}: {
  app: EncoderApp;
  /** The user said the address is already pasted there. */
  byHand: boolean;
  env: ObsEnvironment | null;
  obs: ObsCheck | "loading" | null;
  onAir: boolean;
  ingestLive: boolean;
}): ObsState {
  // During a live nothing asks OBS again, and the picture itself says whether it is connected.
  if (onAir) return ingestLive ? "connected" : "noSignal";
  if (app !== "obs") return byHand ? "byHand" : "toPaste";
  const checked = obs !== null && obs !== "loading";
  if (checked && obs.reachable)
    return obs.pointingAtCorneta ? "connected" : "point";
  if (byHand) return "byHand";
  return obsLights(env, obs).action ?? "checking";
}

export const OBS_STATES: Record<ObsState, TopicState> = {
  connected: { text: "settings.obs.state.connected", tone: "ok" },
  checking: { text: "settings.obs.state.checking", tone: "off" },
  noSignal: { text: "settings.obs.state.noSignal", tone: "warn" },
  byHand: { text: "settings.obs.state.byHand", tone: "ok" },
  toPaste: { text: "settings.obs.state.toPaste", tone: "warn" },
  install: { text: "settings.obs.state.install", tone: "warn" },
  open: { text: "settings.obs.state.open", tone: "off" },
  enableRemote: { text: "settings.obs.state.enableRemote", tone: "warn" },
  password: { text: "settings.obs.state.password", tone: "bad" },
  retry: { text: "settings.obs.state.retry", tone: "warn" },
  point: { text: "settings.obs.state.point", tone: "warn" },
};
