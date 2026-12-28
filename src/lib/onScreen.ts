/** Keeps what the app says about a message on the screen true to what viewers see. */
import { api } from "./api";
import type { Translate } from "./chatSend";
import { encoderApp } from "./encoder";
import { isOn, withSwitch } from "./overlayParts";
import { useStore } from "./store";
import { toast } from "./toast";
import type { AppSettings } from "./types";
import { errMsg } from "./utils";

/** OBS tries to get back to a page it lost every few moments. */
const SETTLE_MS = 3000;

/** Turns on the overlay that shows the message, and the pages with it. */
async function bring(settings: AppSettings) {
  const { overlayEnabled, overlayOff } = settings;
  const { setSettings } = useStore.getState();
  setSettings(withSwitch(settings, "highlight", true));
  if (overlayEnabled) return;
  try {
    await api.overlayStart();
  } catch (error) {
    setSettings({ overlayEnabled, overlayOff });
    toast.error(errMsg(error));
    return;
  }
  await new Promise((done) => setTimeout(done, SETTLE_MS));
}

/** Says so when OBS is sending the live without the overlay in it. */
async function checkObs(t: Translate) {
  const { snapshot, config, obsEnv } = useStore.getState();
  if (!snapshot.ingestLive || !config) return;
  if (encoderApp(config.settings, obsEnv) !== "obs") return;
  const info = await api.overlayStatus();
  if (!info || !useStore.getState().highlightedMessage) return;
  if ([...info.inObs, ...info.asleep].includes("highlight")) return;
  toast.action(
    t("overlays.highlight.missing"),
    t("overlays.obs.put", { app: "OBS" }),
    () => {
      useStore.setState({ overlayFocus: "highlight" });
      useStore.getState().requestNavigate("overlays");
    },
  );
}

/**
 * A message sent to the screen, here or from the phone, brings the overlay that shows it. Turning that
 * overlay off takes the message away.
 */
export function bindOnScreen(t: Translate): () => void {
  let ready = Promise.resolve();
  const unsubscribe = api.subscribeHighlight((message) => {
    const settings = useStore.getState().config?.settings;
    if (!message || !settings) return;
    if (!isOn(settings, "highlight")) ready = bring(settings);
    void ready.then(() => checkObs(t)).catch(() => undefined);
  });
  const unwatch = useStore.subscribe((now, before) => {
    if (now.config === before.config || !now.highlightedMessage) return;
    const [is, was] = [now, before].map(
      ({ config }) => !!config && isOn(config.settings, "highlight"),
    );
    if (was && !is) void now.clearHighlight().catch(() => undefined);
  });
  return () => {
    unsubscribe();
    unwatch();
  };
}
