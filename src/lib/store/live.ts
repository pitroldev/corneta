import { api, IS_TAURI, START_CANCELLED } from "../api";
import { sameJson } from "../configOps";
import { encoderApp } from "../encoder";
import { endedBy } from "../endedLive";
import type { MessageKey } from "../i18n";
import { isRunning } from "../liveTargets";
import { whereTo } from "../readiness";
import { sameRehearsal, waitsForStreamer } from "../rehearsal";
import { askToStart, startObs, type ObsStart } from "../startObs";
import { addStep, capture } from "../telemetry";
import {
  createTelemetryId,
  isUuid,
  normalizeErrorCode,
  type SafePlatform,
} from "../telemetry-schema";
import type {
  EngineSnapshot,
  LiveEnding,
  ObsCheck,
  RehearsalReport,
} from "../types";
import { errMsg, within } from "../utils";
import type {
  RehearsalResult,
  SliceContext,
  StartRequest,
  State,
} from "./types";

/** How long the end of a live waits for OBS to finish its stream. */
const OBS_GOODBYE_MS = 1_500;
/** How long a refused start waits for the news of the engine, which know the cause. */
const ENGINE_ERROR_GRACE_MS = 400;
/** How often OBS is read while a live or a rehearsal waits for its picture. */
const OBS_LOOK_MS = 2_000;
/** How long an order may keep OBS from hearing the next one. */
const OBS_ANSWER_MS = 10_000;
/** How long the engine may take to end a live. */
const STOP_ANSWER_MS = 15_000;
/** How long an answer may take after the news that say the same: the engine cleans up between them. */
const AFTER_NEWS_MS = 5_000;

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const startCancelled = () => new Error(START_CANCELLED);

/** It would send the picture here if asked now. While OBS opens, its picture has no size yet. */
const canStart = (obs: State["obs"]) =>
  obs !== null &&
  obs !== "loading" &&
  obs.reachable &&
  obs.pointingAtCorneta &&
  obs.width > 0;

/**
 * It was closed, or aimed at another server, so it may do now what it refused before. A read that
 * failed proves neither.
 */
const beganAnew = ({ obs, obsEnv }: Pick<State, "obs" | "obsEnv">) =>
  obs !== null &&
  obs !== "loading" &&
  (obs.reachable
    ? !obs.pointingAtCorneta && obs.width > 0
    : obsEnv?.running === false);

/** One live, from the click that asks for it to its end. Its work never touches the next one. */
interface Live<Id extends string | undefined = string | undefined> {
  /** Its name in the engine, unless this window opened in the middle of it. */
  id: Id;
  /** How whoever asked for a live while this one was already on its way calls it. */
  aliases: Set<string>;
  /** Corneta asks OBS for the picture, so the stream of OBS ends along with this live. */
  drivesObs: boolean;
  /** OBS has answered since it could start. Asking again could open the same prompt in it twice. */
  obsAnswered?: boolean;
  asking?: Promise<void>;
  entering: Promise<void>;
  /** Whoever waits for it to enter hears at once that it will not, whatever still runs for it. */
  giveUp: () => void;
  givenUp: Promise<never>;
  /** The engine was asked to start it, so from there on only the engine can end it. */
  sent: boolean;
  /** Someone asked it to end. That stands, even if the engine fails to do it. */
  unwanted: boolean;
  leaving?: Promise<LiveEnding>;
  /** It was on the air, so its end leaves a report. */
  aired: boolean;
  /** One whose start was refused may still run, if only the answer went wrong. */
  over?: "refused" | "ended";
  ended: Promise<void>;
  end: () => void;
}

function newLive<Id extends string | undefined>(
  id: Id,
  sent: boolean,
): Live<Id> {
  let end!: () => void;
  let giveUp!: () => void;
  const ended = new Promise<void>((done) => {
    end = done;
  });
  const givenUp = new Promise<never>((_, fail) => {
    giveUp = () => fail(startCancelled());
  });
  givenUp.catch(() => {});
  return {
    id,
    aliases: new Set(),
    drivesObs: false,
    entering: Promise.resolve(),
    giveUp,
    givenUp,
    sent,
    unwanted: false,
    aired: false,
    ended,
    end,
  };
}

const finish = (one: Live) => {
  one.over = "ended";
  one.end();
};

interface Rehearsal {
  id: string;
  /** The engine has heard of it. */
  asked: boolean;
  cancelled: boolean;
  outcome: Promise<RehearsalResult | null>;
}

type LiveSlice = Pick<
  State,
  | "entering"
  | "refusal"
  | "start"
  | "obsStart"
  | "pointObsAndStream"
  | "resumeObsStream"
  | "stopping"
  | "stop"
  | "ended"
  | "closeEnded"
  | "offerWayBack"
  | "rehearsal"
  | "rehearsing"
  | "runRehearsal"
  | "cancelRehearsal"
  | "clearRehearsal"
>;

export function createLiveSlice(
  { set, get, persist, flushSave }: SliceContext,
  {
    saveFailure,
    readObs,
    say,
  }: {
    /** Why the settings file lacks what is on screen, or null when it has all of it. */
    saveFailure: () => string | null;
    /** Asks OBS again, for this slice and for the screen. */
    readObs: () => Promise<ObsCheck>;
    say: (key: MessageKey) => string;
  },
): {
  slice: LiveSlice;
  /** What news from the engine change here; null when they are old, about a live that is over. */
  hear: (snapshot: EngineSnapshot) => Partial<State> | null;
} {
  let live: Live | null = null;
  /** By name, because the engine may tell the end of one after the next was asked for. */
  const lives = new Map<string | undefined, Live>();
  let trial: Rehearsal | null = null;
  /** Settles once every live asked to end so far has ended. */
  let goodbyes: Promise<unknown> = Promise.resolve();

  const goesOn = (one: Live) => live === one && !one.unwanted && !one.over;
  const waitsForPicture = (one: Live) => {
    const { ingestLive, operationId } = get().snapshot;
    return goesOn(one) && !(ingestLive && operationId === one.id);
  };

  const mayDriveObs = () => {
    const { config, obsEnv } = get();
    return (
      !!config?.settings.autoStartObs &&
      encoderApp(config.settings, obsEnv) === "obs"
    );
  };

  /** The live of this moment, which may have begun before this window opened. */
  const current = () => {
    const { snapshot } = get();
    const { operationId, state } = snapshot;
    const unknown = !live || (live.over && live.id !== operationId);
    if (unknown && isRunning(snapshot)) {
      live = lives.get(operationId) ?? newLive(operationId, true);
      if (!lives.has(operationId)) {
        lives.set(operationId, live);
        live.aired = state === "live";
        live.drivesObs = mayDriveObs();
      }
    }
    return live;
  };

  // OBS obeys in the order it was asked, so a stop never overtakes the start it cancels. A start
  // that nobody waits for anymore when its turn comes is not given, and answers null.
  let obsOrders: Promise<unknown> = Promise.resolve();
  const orderObs = (one: Live, start: boolean) => {
    if (start) one.drivesObs = true;
    const order = obsOrders.then(() =>
      !start || waitsForPicture(one)
        ? within(
            api.obsSetStream(start, one.id),
            OBS_ANSWER_MS,
            say("golive.obs.silent"),
          )
        : null,
    );
    obsOrders = order.catch(() => {});
    return order;
  };
  const lookAtObs = async () => {
    await get().pollObs();
    const { obs, refreshObsEnv } = get();
    // The process list tells a closed OBS from one that does not answer.
    if (obs === null || obs === "loading" || !obs.reachable)
      await refreshObsEnv();
  };
  /** Whoever has to do something in OBS sees where it sends the picture now. */
  const tellObsStart = async (mine: Live, outcome: ObsStart) => {
    if (outcome !== "obs-ok") await get().pollObs();
    mine.obsAnswered =
      outcome === "obs-ok" ||
      outcome === "obs-refused" ||
      (outcome === "obs-failed" && canStart(get().obs));
    if (goesOn(mine)) set({ obsStart: outcome });
  };
  const askOnce = async (mine: Live) => {
    const outcome = await askToStart(() => orderObs(mine, true));
    if (outcome) await tellObsStart(mine, outcome);
  };
  const askObs = (mine: Live) =>
    (mine.asking ??= askOnce(mine).finally(() => {
      mine.asking = undefined;
    }));
  /**
   * Reads OBS until the picture arrives, for a streamer who may be solving what keeps it from
   * coming, and starts it as soon as that works.
   */
  const followObs = async (mine: Live) => {
    for (;;) {
      await sleep(OBS_LOOK_MS);
      if (!waitsForPicture(mine)) return;
      await lookAtObs();
      if (beganAnew(get())) mine.obsAnswered = false;
      if (!canStart(get().obs) || !mine.drivesObs || mine.obsAnswered) continue;
      if (!waitsForPicture(mine)) return;
      set({ obsStart: null });
      await askObs(mine);
    }
  };

  /** The engine reads the settings file, so what is on screen has to be there first. */
  const settle = async () => {
    await flushSave();
    const { config } = get();
    if (!config || !saveFailure()) return;
    persist(config);
    await flushSave();
    const failure = saveFailure();
    if (failure) throw new Error(failure);
  };

  /** Takes the engine for this live. False when `prepare` gave it up. */
  const claim = async (
    mine: Live<string>,
    { resume, prepare }: StartRequest,
  ): Promise<boolean> => {
    const wanted = () => goesOn(mine);
    const proceed = () => {
      if (!wanted()) throw startCancelled();
    };
    const { config } = get();
    const approved = whereTo(get());
    const targets = (config?.targets ?? []).filter(({ enabled }) => enabled);
    let requested = false;
    const request = () => {
      requested = true;
      capture("live_start_requested", {
        operation_id: mine.id,
        mode: config?.mode ?? "per-platform",
        target_count: targets.length,
        platforms: [
          ...new Set(targets.map(({ platformId }) => platformId)),
        ].sort() as SafePlatform[],
        brb_enabled: config?.settings.brbEnabled ?? false,
        record_video_enabled: config?.settings.recordVideo ?? false,
      });
    };
    addStep("live_start_requested", {
      operation_id: mine.id,
      stage: "engine_start",
    });
    try {
      await goodbyes;
      proceed();
      if (prepare && !(await prepare(wanted))) {
        finish(mine);
        return false;
      }
      await settle();
      proceed();
      if (!sameJson(whereTo(get()), approved))
        throw new Error(say("golive.error.changed"));
      set({ viewers: { total: 0, anyLive: false, items: [] } });
      // The UI owns request intent before invoke; native code owns subsequent outcomes.
      request();
      mine.sent = true;
      await api.start(mine.id, resume);
      proceed();
      return true;
    } catch (error) {
      if (mine.sent && wanted()) await sleep(ENGINE_ERROR_GRACE_MS);
      const { snapshot } = get();
      const heard = snapshot.operationId === mine.id;
      const running = heard && isRunning(snapshot);
      // Only the answer went wrong.
      if (running && wanted()) return true;
      if (!running) mine.over ??= mine.sent ? "refused" : "ended";
      const rustSawOperation =
        IS_TAURI &&
        requested &&
        (error === START_CANCELLED ||
          heard ||
          String(error).includes(`operation_id: ${mine.id}`));
      const reason = mine.unwanted ? START_CANCELLED : errMsg(error);
      const cancelled = reason.includes(START_CANCELLED);
      if (!rustSawOperation) {
        if (!requested) request();
        capture("live_start_failed", {
          operation_id: mine.id,
          stage: "ui_pre_command",
          error_code: normalizeErrorCode(
            cancelled ? START_CANCELLED : error,
            "engine_start_failed",
          ),
          cancelled,
        });
      }
      if (cancelled) throw startCancelled();
      // A rehearsal that keeps the engine busy says so by itself, on the same bar.
      if (live === mine && !heard && !trial) set({ refusal: reason });
      throw error;
    }
  };

  /** Only OBS can be opened and started for the streamer. */
  const bringPicture = async (mine: Live) => {
    const { config, obsEnv } = get();
    if (!config) return;
    if (encoderApp(config.settings, obsEnv) !== "obs")
      return set({ obsStart: "manual" });
    mine.drivesObs = config.settings.autoStartObs;
    const outcome = mine.drivesObs
      ? await startObs(
          {
            check: readObs,
            environment: () => get().refreshObsEnv(),
            open: () => api.openObs(),
            stream: () => orderObs(mine, true),
            waiting: () => waitsForPicture(mine),
            onOpening: () => set({ obsStart: "opening" }),
            sleep,
          },
          config.settings.obsManual,
        )
      : "manual";
    if (!goesOn(mine)) return;
    await tellObsStart(mine, outcome);
    void followObs(mine);
  };

  const enter = async (mine: Live<string>, how: StartRequest) => {
    let taken = false;
    try {
      taken = await claim(mine, how);
      if (taken) await bringPicture(mine);
    } finally {
      // One that the engine took is on its way until its first news.
      if (!taken && live === mine) set({ entering: false });
    }
  };

  const endingOf = ({ aired }: Live): LiveEnding =>
    aired ? "ended" : "cancelled";

  const leave = async (one: Live): Promise<LiveEnding> => {
    one.unwanted = true;
    one.giveUp();
    set({ stopping: true, entering: false });
    if (one.id)
      addStep("live_stop_requested", {
        operation_id: one.id,
        stage: "engine_stop",
      });
    const settled = Promise.all([
      flushSave(),
      // OBS may be unavailable after the native stream has already stopped.
      one.drivesObs ? orderObs(one, false).catch(() => {}) : undefined,
    ]);
    try {
      // OBS ends its stream better while Corneta still receives it, but the live never waits long
      // for a program that does not answer, and a cancelled start does not wait at all.
      if (one.aired) await Promise.race([settled, sleep(OBS_GOODBYE_MS)]);
      if (one.sent)
        await Promise.race([
          api.stop(one.id),
          within(one.ended, STOP_ANSWER_MS, say("golive.stop.silent")).then(
            () => sleep(AFTER_NEWS_MS),
          ),
        ]);
      // Once the news of the end came first, someone may have seen its report already.
      if (one.aired && one.over !== "ended") set({ unseenReport: true });
      finish(one);
      return endingOf(one);
    } finally {
      if (live === one) set({ stopping: false });
    }
  };

  const rehearse = async (mine: Rehearsal): Promise<RehearsalResult | null> => {
    let result: RehearsalReport | null = null;
    let unsubscribe = () => {};
    try {
      // The OBS of the last live may still be on its way to stop.
      await Promise.all([goodbyes, obsOrders]);
      await settle();
      if (mine.cancelled) return null;
      const tried = get();
      let said: RehearsalReport["obs"] = "notAsked";
      let lookedAt = 0;
      let end!: (report: RehearsalReport) => void;
      const ended = new Promise<RehearsalReport>((done) => {
        end = done;
      });
      unsubscribe = api.subscribeRehearsal((report) => {
        // The end of the rehearsal before this one may only be told now.
        if (report.id !== mine.id) return;
        set({ rehearsal: report });
        if (report.phase === "done") end(report);
        const now = Date.now();
        // The screen tells what is left to do in OBS, and the streamer may be doing it.
        if (
          report.obs !== said ||
          (waitsForStreamer(report) && now - lookedAt >= OBS_LOOK_MS)
        ) {
          lookedAt = now;
          void lookAtObs();
        }
        said = report.obs;
      });
      mine.asked = true;
      const rehearsal = await Promise.race([
        api.runRehearsal(mine.id),
        ended.then((report) => sleep(AFTER_NEWS_MS).then(() => report)),
      ]);
      const stands = sameRehearsal(tried, get());
      if (stands) result = rehearsal;
      return { rehearsal, stands };
    } catch (error) {
      if (mine.cancelled) return null;
      throw error;
    } finally {
      unsubscribe();
      if (trial === mine) {
        trial = null;
        // After a failure nothing of it stays on screen.
        set({ rehearsing: false, rehearsal: result });
      }
    }
  };

  const hear = (snapshot: EngineSnapshot): Partial<State> | null => {
    const running = isRunning(snapshot);
    const { operationId } = snapshot;
    const before = get();
    const one = operationId ? lives.get(operationId) : undefined;
    const isNow = one !== undefined && one === live;
    if (one && !running) finish(one);
    else if (one) {
      if (one.over === "ended") return null;
      if (one.over) {
        one.over = undefined;
        one.entering = Promise.resolve();
      }
      if (snapshot.state === "live") one.aired = true;
    }
    return {
      ...(isNow && { entering: false }),
      ...(running
        ? { refusal: null, ended: null }
        : before.snapshot.state === "live" && {
            unseenReport: true,
            // The next live, already on its way, takes the screen.
            ended: before.entering
              ? null
              : endedBy(snapshot, before, Date.now()),
          }),
      ...(isUuid(operationId) &&
        (isNow || !live || live.over) && { lastOperationId: operationId }),
    };
  };

  const slice: LiveSlice = {
    entering: false,
    refusal: null,
    obsStart: null,
    start(how = {}) {
      const running = current();
      // A second click, the shortcut and the phone all ask for the live already on its way.
      if (running && goesOn(running)) {
        if (how.id) running.aliases.add(how.id);
        return running.entering;
      }
      const mine = newLive(how.id ?? createTelemetryId(), false);
      live = mine;
      lives.set(mine.id, mine);
      set({
        lastOperationId: mine.id,
        entering: true,
        stopping: false,
        ended: null,
        obsStart: null,
        refusal: null,
        // A rehearsal still running keeps its place on screen, and the engine.
        ...(!trial && { rehearsal: null }),
      });
      mine.entering = Promise.race([enter(mine, how), mine.givenUp]);
      return mine.entering;
    },
    async pointObsAndStream() {
      const mine = current();
      if (!mine) return;
      try {
        await get().configureObs();
      } catch (error) {
        // Once the live is over, nobody waits for its OBS.
        if (goesOn(mine)) throw error;
        return;
      }
      await askObs(mine);
    },
    async resumeObsStream() {
      const mine = current();
      const answer = mine && (await orderObs(mine, true));
      if (answer === "refused") throw new Error(say("golive.start.refused"));
      // Its last check may not know that it points somewhere else by now.
      if (answer === "elsewhere") await get().pollObs();
    },
    stopping: false,
    ended: null,
    closeEnded: () => set({ ended: null }),
    offerWayBack: (wayBack) =>
      set(({ ended }) =>
        ended?.dropped && ended.wayBack !== wayBack
          ? { ended: { ...ended, wayBack } }
          : {},
      ),
    async stop(id) {
      const ending = current();
      if (id && ending?.id !== id && !ending?.aliases.has(id)) {
        // The engine remembers it, in case the start it cancels is still on its way.
        await api.stop(id);
        const { snapshot, entering } = get();
        return entering || isRunning(snapshot) ? "another" : "cancelled";
      }
      if (!ending) return "cancelled";
      if (ending.over) return endingOf(ending);
      if (!ending.leaving) {
        // One that the engine failed to end goes on, and can be asked to end again.
        ending.leaving = leave(ending).finally(() => {
          ending.leaving = undefined;
        });
        goodbyes = Promise.allSettled([goodbyes, ending.leaving]);
      }
      return ending.leaving;
    },
    rehearsal: null,
    rehearsing: false,
    runRehearsal() {
      if (trial) return trial.outcome;
      const mine: Rehearsal = {
        id: createTelemetryId(),
        asked: false,
        cancelled: false,
        outcome: Promise.resolve(null),
      };
      trial = mine;
      set({ rehearsing: true, rehearsal: null, ended: null });
      mine.outcome = rehearse(mine);
      return mine.outcome;
    },
    async cancelRehearsal() {
      const mine = trial;
      if (!mine) return;
      if (mine.asked) return api.cancelRehearsal(mine.id);
      mine.cancelled = true;
      trial = null;
      set({ rehearsing: false });
    },
    clearRehearsal() {
      if (!get().rehearsing) set({ rehearsal: null });
    },
  };
  return { slice, hear };
}
