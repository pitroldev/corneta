import { create } from "zustand";
import { api } from "../lib/api";
import { pauseLook, type DrawnLook } from "../lib/channelLook";
import type { I18n } from "../lib/i18n";
import { runWhenIdle } from "../lib/idle";
import { isRunning } from "../lib/liveTargets";
import {
  NO_PAUSE,
  pauseReach,
  pausePhase,
  watchPause,
  wayBack,
  type PauseWatch,
} from "../lib/livePause";
import { onPageClock } from "../lib/pageClock";
import { platformName } from "../lib/platforms";
import { joinNames } from "../lib/readiness";
import { useStore } from "../lib/store";
import { toast, useToasts } from "../lib/toast";
import type { EngineSnapshot, TargetStatus } from "../lib/types";
import { errMsg } from "../lib/utils";

interface PauseSession extends PauseWatch {
  /** What this window asked for and the engine has not confirmed. */
  asked: "pause" | "return" | null;
  /** The pause screen this live began with, as an image address. */
  screen: string | null;
  /** The look Corneta drew it with; undefined for a file of the streamer's own. */
  drawn: DrawnLook | null | undefined;
}

/** The pause of the live on air, the same for every screen of this window. */
export const usePause = create<PauseSession>(() => ({
  ...NO_PAUSE,
  asked: null,
  screen: null,
  drawn: null,
}));

useStore.subscribe(({ snapshot }, { snapshot: before }) => {
  if (snapshot === before) return;
  // The engine loads the pause screen as soon as it starts, and goes on with it whatever changes.
  if (isRunning(snapshot) && !isRunning(before)) keepLook();
  if (snapshot.state === "live" && before.state !== "live")
    runWhenIdle(fetchScreen);
  follow(snapshot);
});

function follow(live: EngineSnapshot) {
  const { asked, screen, ...watch } = usePause.getState();
  if (watch.since === null && !asked && !live.forcedBrb) return;
  // The first moment of a video may not have been ready when the live began.
  if (watch.since === null && live.forcedBrb && !screen) fetchScreen();
  const waiting =
    live.state === "live" && asked === (live.forcedBrb ? "return" : "pause");
  const brbSince = live.brbSince && onPageClock(live.brbSince);
  const next = watchPause(watch, { ...live, brbSince }, performance.now());
  usePause.setState({ ...next, asked: waiting ? asked : null });
  if (!said || said.about === situation(next, live)) return;
  useToasts.getState().dismiss(said.id);
  said = null;
}

/** The last notice of the pause. It leaves with what it says, which is whether the mic is open. */
let said: { id: string; about: string } | null = null;

function situation(watch: PauseWatch, { targets }: EngineSnapshot): string {
  const phase = pausePhase(watch);
  if (phase !== "on") return `${phase} ${watch.stuck}`;
  const { mic, open, waiting } = pauseReach(targets, phase);
  const named = mic === "some" ? open : mic === "but" ? waiting : [];
  return [phase, mic, ...named.map(({ targetId }) => targetId)].join(" ");
}

function say(kind: "success" | "info" | "error", text: string) {
  const id = toast[kind](text);
  const about = situation(usePause.getState(), useStore.getState().snapshot);
  said = id ? { id, about } : null;
}

/** Counts the lives, for an answer about one not to be taken for another. */
let round = 0;

function keepLook() {
  round += 1;
  const { config, chatLogin } = useStore.getState();
  if (!config) return;
  const drawn = (config.settings.brbSlateKind ?? "auto") === "auto";
  usePause.setState({
    screen: null,
    drawn: drawn ? (pauseLook(config.settings, chatLogin) ?? null) : undefined,
  });
}

function fetchScreen() {
  const asked = round;
  api
    .getLivePausePicture()
    .then((picture) => {
      if (picture && asked === round)
        usePause.setState({ screen: `data:image/jpeg;base64,${picture}` });
    })
    .catch(() => {});
}

/** False when the engine refused, which this already told. */
async function ask(asked: "pause" | "return"): Promise<boolean> {
  if (usePause.getState().asked) return false;
  usePause.setState({ asked });
  try {
    await api.setForceBrb(asked === "pause");
    return true;
  } catch (error) {
    usePause.setState({ asked: null });
    toast.error(errMsg(error));
    return false;
  }
}

export const namesOf = (targets: TargetStatus[], t: I18n["t"]) =>
  joinNames(
    targets.map(({ name, platformId }) => name || platformName(platformId, t)),
    t,
  );

/**
 * The engine agrees at once, and the picture takes its time to change: gives the first answer that
 * is not `null`.
 */
const whenPicture = <T>(answer: (watch: PauseWatch) => T | null) =>
  new Promise<T>((resolve) => {
    const look = () => {
      const { asked, ...watch } = usePause.getState();
      const given = asked ? null : answer(watch);
      if (given === null) return;
      off();
      resolve(given);
    };
    const off = usePause.subscribe(look);
    look();
  });

export async function takeBreak(t: I18n["t"]) {
  if (!(await ask("pause"))) return;
  const phase = await whenPicture((watch) => {
    const phase = pausePhase(watch);
    return phase === "entering" ? null : phase;
  });
  // The streamer came back before that, or the live is over.
  if (phase !== "on") return;
  const { mic, open, waiting } = pauseReach(
    useStore.getState().snapshot.targets,
    phase,
  );
  if (mic === "none") say("error", t("golive.brb.toast.notOn"));
  else if (mic === "some")
    say("info", t("golive.brb.toast.onBut", { names: namesOf(open, t) }));
  else if (mic === "but")
    say("info", t("golive.brb.toast.onWait", { names: namesOf(waiting, t) }));
  else if (mic === "one" || mic === "all")
    say("success", t("golive.brb.toast.on"));
}

export async function comeBack(t: I18n["t"]) {
  if (!(await ask("return"))) return;
  const how = await whenPicture((watch) =>
    wayBack(watch, useStore.getState().snapshot),
  );
  if (how === "back") say("success", t("golive.brb.toast.back"));
  else if (how === "noPicture") say("error", t("golive.brb.toast.noPicture"));
  else if (how === "stuck") say("error", t("golive.brb.stuck.title"));
}

/** One button and one key for both ways. A pause already on its way out is left to finish. */
export async function switchPause(t: I18n["t"]) {
  const phase = pausePhase(usePause.getState());
  if (phase === "returning") return;
  await (phase === "off" ? takeBreak(t) : comeBack(t));
}
