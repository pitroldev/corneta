import { create } from "zustand";
import { api } from "./api";
import { encoderApp } from "./encoder";
import * as cfgOps from "./configOps";
import { isHeld, markSecret } from "./leftSecrets";
import { createChatSlice } from "./store/chat";
import { createLiveSlice } from "./store/live";
import { createNavigationSlice } from "./store/navigation";
import { createOauthSlice } from "./store/oauth";
import { withMarked } from "./setupPicks";
import type { State, T } from "./store/types";
import { addStep, capture } from "./telemetry";
import {
  fpsBucket,
  normalizeErrorCode,
  resolutionBucket,
} from "./telemetry-schema";
import { toast } from "./toast";
import type {
  AppConfig,
  EncoderInfo,
  EngineSnapshot,
  ObsCheck,
  Target,
} from "./types";
import { heardAgo } from "./pageClock";
import { errMsg, uid } from "./utils";
import { createObsCoordinator, ObsConfigSaveError } from "./obsCoordinator";

import { addBitrates, liveTargetsSignature, markDrops } from "./liveTargets";
export const EMPTY_TARGETS: Target[] = [];

// Share one encoder probe per webview to avoid duplicate FFmpeg processes.
let encoderLoadPromise: Promise<EncoderInfo[]> | null = null;

const EMPTY_SNAPSHOT: EngineSnapshot = {
  state: "stopped",
  startedAt: null,
  ingestLive: false,
  targets: {},
};

export function downTargets(snapshot: EngineSnapshot): number {
  return Object.values(snapshot.targets).filter(
    (t) =>
      t.state === "error" ||
      t.state === "reconnecting" ||
      t.state === "signal-lost",
  ).length;
}

/** Two answers of OBS about the same picture; what it sends needs no new read. */
const samePicture = (before: State["obs"], now: ObsCheck) =>
  before !== null &&
  before !== "loading" &&
  before.reachable === now.reachable &&
  before.width === now.width &&
  before.height === now.height &&
  before.fps === now.fps &&
  before.videoCodec === now.videoCodec;

let prefetched: Promise<AppConfig> | undefined;
export function prefetchConfig() {
  prefetched ??= api.getConfig();
  void prefetched.catch(() => {});
}

function cachedUpload() {
  try {
    const info = JSON.parse(localStorage.getItem("corneta.upload") ?? "null");
    if (
      info?.mbps > 0 &&
      Number.isFinite(info.mbps) &&
      Date.now() >= info.at &&
      Date.now() - info.at < 7 * 86400000
    )
      return info.mbps as number;
  } catch {
    /* Storage is optional in restricted webviews. */
  }
  return null;
}

async function readConfig(t: T): Promise<AppConfig> {
  const request = prefetched ?? api.getConfig();
  prefetched = undefined;
  let config = await request;
  if (!config.profiles || config.profiles.length === 0) {
    const id = uid("prof");
    config = {
      ...config,
      profiles: [
        {
          id,
          name: t("core.profile.default.name"),
          mode: config.mode,
          targets: config.targets,
        },
      ],
      activeProfileId: id,
    };
    config = await api.saveConfig(config);
  } else if (!config.profiles.some((p) => p.id === config.activeProfileId)) {
    const p = config.profiles[0];
    config = {
      ...config,
      activeProfileId: p.id,
      mode: p.mode,
      targets: p.targets.map((t) => ({ ...t })),
    };
  }
  return config;
}

export const useStore = create<State>((set, get) => {
  /** The platforms of each profile in their order, with the removed ones: any can be the first back. */
  const orders = new Map<string, string[]>();
  let uploadTask: Promise<void> | null = null;
  // Queue writes immediately and in order; asynchronous beforeunload is not reliable in WebView.
  // Edits made while a save is in flight collapse into one follow-up save of the latest config.
  let saveChain: Promise<void> = Promise.resolve();
  // A window advances saveRevision only together with that revision's content, so every save it
  // sends already contains every change up to the revision it claims.
  let saveRevision = 0;
  let savedConfig: AppConfig | null = null;
  // Newest config another window saved while this window still had unsaved edits.
  let pendingRemote: AppConfig | null = null;
  let queuedConfig: AppConfig | null = null;
  let saving = false;
  let saveFailed = false;
  let translate: T | null = null;
  let obsReads = 0;
  let newestObsRead = 0;
  const keyChanged = () =>
    set(({ keyChanges }) => ({ keyChanges: keyChanges + 1 }));
  const flushSave = async () => {
    // Whoever waits reads the file next, so it also needs the edits that arrive meanwhile.
    let pending: Promise<void>;
    do {
      pending = saveChain;
      await pending;
    } while (pending !== saveChain);
  };
  const confirmSaved = (config: AppConfig) => {
    savedConfig = config;
    saveRevision = config.revision;
    if (pendingRemote && pendingRemote.revision <= config.revision)
      pendingRemote = null;
  };
  // save_config rejects a revision older than the file. When another window saved first, rebase the
  // unsaved edits onto the file instead of dropping them; any other failure leaves them unsaved.
  const rebaseOnNewerFile = async (sentRevision: number) => {
    let file: AppConfig;
    try {
      file = await api.getConfig();
    } catch {
      return false;
    }
    if (!(file.revision > sentRevision)) return false;
    const base = savedConfig ?? file;
    confirmSaved(file);
    persist(cfgOps.rebaseConfig(base, get().config ?? file, file));
    return true;
  };
  const saveQueued = async (): Promise<void> => {
    const next = queuedConfig;
    if (!next) return;
    queuedConfig = null;
    saving = true;
    const revision = saveRevision;
    let rebased = false;
    try {
      const saved = await api.saveConfig({ ...next, revision });
      saveFailed = false;
      confirmSaved(saved);
      if (!queuedConfig) {
        // A config another window saved on top of this one supersedes it.
        const latest = pendingRemote ?? saved;
        confirmSaved(latest);
        // Keep nested selectors stable when the native save only advances the revision.
        const revised = { ...next, revision: latest.revision };
        set({
          config: cfgOps.sameJson(revised, latest) ? revised : latest,
        });
      }
    } catch (error) {
      rebased = await rebaseOnNewerFile(revision);
      if (!rebased) {
        if (!saveFailed && translate)
          toast.error(translate("core.config.saveFailed"));
        saveFailed = true;
        console.error("Failed to save configuration", error);
      }
    } finally {
      saving = false;
    }
    // Retry within this queue step so callers awaiting flushSave also wait for the rebased save.
    if (rebased) await saveQueued();
  };
  const persist = (config: AppConfig) => {
    const next = cfgOps.withActiveProfile(config);
    set({ config: next });
    const scheduled = queuedConfig !== null;
    queuedConfig = next;
    if (!scheduled) saveChain = saveChain.then(saveQueued);
  };

  const obs = createObsCoordinator({
    async flushSave() {
      await flushSave();
      if (saveFailed) throw new ObsConfigSaveError();
    },
    configKey() {
      const config = get().config;
      // In-memory only: never log or persist this coordinator key.
      return JSON.stringify([config?.ingest, config?.settings.obsPassword]);
    },
    check: () => api.obsCheck(),
    configure: () => api.obsAutoconfigure(),
  });
  const publishObs = (now: ObsCheck, force = false) => {
    const before = get().obs;
    set({ obs: now });
    if (force || !samePicture(before, now)) void get().refreshObsStream();
  };
  const readObs = async () => {
    const now = await obs.check(true);
    publishObs(now);
    return now;
  };
  const live = createLiveSlice(
    { set, get, persist, flushSave },
    {
      saveFailure: () =>
        saveFailed
          ? (translate?.("core.config.saveFailed") ?? "config_save_failed")
          : null,
      readObs,
      say: (key) => translate?.(key) ?? key,
    },
  );

  return {
    ...createOauthSlice({ set, get, persist, flushSave }),
    ...createChatSlice({ set, get, persist, flushSave }),
    ...createNavigationSlice({ set, get, persist, flushSave }),
    ...live.slice,
    loaded: false,
    bootError: null,
    config: null,
    snapshot: EMPTY_SNAPSHOT,
    downCount: 0,
    totalKbps: 0,
    targetsSignature: "[]",
    targetStates: [],
    errorClosed: false,
    closeError: () => set({ errorClosed: true, refusal: null }),
    losses: {},
    bitrates: {},
    encoders: [],
    encodersError: false,
    uploadMbps: cachedUpload(),
    lastOperationId: null,
    async loadForPopout(t) {
      translate = t;
      try {
        const [config, chatConnected] = await Promise.all([
          readConfig(t),
          api.chatRunning().catch(() => false),
          get().loadAuthStatus(),
        ]);
        if (!get().loaded) {
          confirmSaved(config);
          set({ config, chatConnected, loaded: true, bootError: null });
        }
      } catch (error) {
        set({ bootError: errMsg(error) });
      }
    },
    async load(t) {
      // Encoder probing starts native processes, so keep it off the initial configuration load path.
      set({ bootError: null });
      translate = t;
      let config: AppConfig;
      try {
        config = await readConfig(t);
      } catch (error) {
        // Expose config failures and complete loading so the boot screen can offer recovery.
        console.error("Failed to load configuration", error);
        set({ bootError: String(error) });
        return;
      }
      confirmSaved(config);
      saveFailed = false;
      set({ config, loaded: true });
      api
        .takeConfigNotice()
        .then((file) => {
          if (file) toast.error(t("core.config.setAside", { file }));
        })
        .catch(() => {});
      try {
        set({ chatConnected: await api.chatRunning() });
      } catch {
        /* Keep the disconnected default when the backend is unavailable. */
      }
      try {
        const newest = await api.latestSessionEndedAt(t);
        const seenAt = Number(
          localStorage.getItem("corneta.lastSeenReportAt") || 0,
        );
        if (seenAt === 0) {
          // Existing sessions should not appear unread when the visit timestamp is first introduced.
          localStorage.setItem("corneta.lastSeenReportAt", String(Date.now()));
        } else if (newest && newest > seenAt) {
          set({ unseenReport: true });
        }
      } catch {
        /* An empty session directory is valid. */
      }
    },
    bindEngine(t) {
      const onVideoStall = () => toast.error(t("core.video.stalled"));
      return api.subscribe((snapshot) => {
        heardAgo(snapshot.startedAt, snapshot.liveMs);
        heardAgo(snapshot.brbSince, snapshot.brbMs);
        const news = live.hear(snapshot);
        if (!news) return;
        const previousSnapshot = get().snapshot;
        const prev = previousSnapshot.state;
        const targets = Object.values(snapshot.targets);
        // What the destinations of the last live went through says nothing about this one.
        const { losses, bitrates } =
          prev === "live" || prev === "starting"
            ? get()
            : { losses: {}, bitrates: {} };
        const before = get().targetStates;
        const targetStates =
          before.length === targets.length &&
          targets.every(
            ({ name, targetId, state }, i) =>
              name === before[i].name &&
              state === before[i].state &&
              targetId === before[i].targetId,
          )
            ? before
            : targets.map(({ name, targetId, state }) => ({
                name,
                targetId,
                state,
              }));
        let totalKbps = 0;
        for (const item of targets) {
          if (item.state === "brb" || item.state === "live")
            totalKbps += item.bitrateKbps ?? 0;
        }
        set({
          ...news,
          snapshot,
          targetStates,
          ...(snapshot.state !== "error" && { errorClosed: false }),
          losses: markDrops(
            losses,
            previousSnapshot.targets,
            snapshot.targets,
            Date.now(),
          ),
          bitrates: addBitrates(
            bitrates,
            previousSnapshot.targets,
            snapshot.targets,
          ),
          totalKbps,
          downCount: downTargets(snapshot),
          targetsSignature:
            targetStates === before
              ? get().targetsSignature
              : liveTargetsSignature(snapshot.targets),
        });
        if (prev !== "live" && snapshot.state === "live") {
          const s = get();
          if (s.lastOperationId)
            addStep("live_became_active", { operation_id: s.lastOperationId });
          const st = s.config?.settings;
          const hasSources =
            (st?.chatSources ?? []).some((x) => x.enabled && x.value.trim()) ||
            (st?.alertSources ?? []).some((x) => x.enabled && x.hasToken);
          if ((st?.chatAutoConnect ?? true) && hasSources && !s.chatConnected) {
            s.connectChat(t).catch(() =>
              toast.error(t("core.chat.autoConnect.failed")),
            );
          }
        }
      }, onVideoStall);
    },
    bindConfigSync() {
      // Apply other-window saves without persisting again to avoid write loops.
      return api.subscribeConfigChanged((config) => {
        // Echoes of this window's saves and late broadcasts must not roll back newer state.
        if (config.revision <= saveRevision) return;
        if (queuedConfig || saving) {
          // Keep unsaved edits; saveQueued reconciles them with this config once their save settles.
          if (!pendingRemote || config.revision > pendingRemote.revision)
            pendingRemote = config;
          return;
        }
        saveFailed = false;
        confirmSaved(config);
        set({ config });
      });
    },
    addTarget(platformId) {
      const config = get().config;
      if (!config) return;
      const { config: next, id } = cfgOps.addTarget(config, platformId);
      persist(next);
      return id;
    },
    markPlatforms(marked, own) {
      const config = get().config;
      if (!config) return;
      persist(withMarked(config, marked, own));
    },
    updateTarget(id, patch) {
      const config = get().config;
      if (!config) return;
      persist(cfgOps.updateTarget(config, id, patch));
    },
    removeTarget(id) {
      const config = get().config;
      const target = config?.targets.find((one) => one.id === id);
      if (!config || !target) return;
      const profileId = config.activeProfileId;
      const order = cfgOps.withMissing(
        orders.get(profileId) ?? [],
        cfgOps.idsOf(config.targets),
      );
      orders.set(profileId, order);
      persist(cfgOps.removeTarget(config, id));
      return {
        target,
        order,
        bringBack() {
          const now = get().config;
          if (!now) return;
          const back = cfgOps.insertTarget(now, target, order, profileId);
          if (back !== now) persist(back);
        },
      };
    },
    async joinTarget(id) {
      // The engine reads the file, as at the start.
      await flushSave();
      await api.joinTarget(id);
      const config = get().config;
      if (config) persist(cfgOps.updateTarget(config, id, { enabled: true }));
    },
    toggleTarget(id) {
      const config = get().config;
      if (!config) return;
      persist(cfgOps.toggleTarget(config, id));
    },
    reorderTargets(ordered) {
      const config = get().config;
      if (!config) return;
      persist(cfgOps.reorderTargets(config, ordered));
    },
    duplicateTarget(id) {
      const config = get().config;
      if (!config) return;
      const next = cfgOps.duplicateTarget(config, id, uid("tgt"));
      if (next !== config) persist(next);
    },
    moveTarget(id, dir) {
      const config = get().config;
      if (!config) return;
      const next = cfgOps.moveTarget(config, id, dir);
      if (next !== config) persist(next);
    },
    setMode(mode) {
      const config = get().config;
      if (!config) return;
      persist({ ...config, mode });
    },
    setIngest(patch) {
      const config = get().config;
      if (!config) return;
      persist({ ...config, ingest: { ...config.ingest, ...patch } });
    },
    setSettings(patch) {
      const config = get().config;
      if (!config) return;
      persist({ ...config, settings: { ...config.settings, ...patch } });
      const wanted = patch.autostart;
      if (wanted !== undefined) {
        api.setAutostart(wanted).catch((error: unknown) => {
          toast.error(errMsg(error));
          // Keep the switch truthful when Windows refused the startup entry.
          const current = get().config;
          if (current?.settings.autostart === wanted)
            persist({
              ...current,
              settings: { ...current.settings, autostart: !wanted },
            });
        });
      }
    },
    loadProfile(id) {
      const config = get().config;
      if (!config) return;
      const next = cfgOps.loadProfile(config, id);
      if (next !== config) persist(next);
    },
    addProfile(label) {
      const config = get().config;
      if (!config) return;
      persist(cfgOps.addProfile(config, uid("prof"), label));
    },
    removeProfile(id) {
      const config = get().config;
      if (!config) return;
      const next = cfgOps.removeProfile(config, id);
      if (next === config) return;
      const { profiles, activeProfileId } = cfgOps.withActiveProfile(config);
      const index = profiles.findIndex((profile) => profile.id === id);
      const wasActive = activeProfileId === id;
      persist(next);
      return () => {
        const now = get().config;
        if (!now) return;
        // A live that started meanwhile keeps the platforms it started with.
        const { state } = get().snapshot;
        const running = state === "live" || state === "starting";
        const back = cfgOps.insertProfile(
          now,
          profiles[index],
          index,
          wasActive && !running,
        );
        if (back !== now) persist(back);
      };
    },
    renameProfile(id, name) {
      const config = get().config;
      if (!config) return;
      persist(cfgOps.renameProfile(config, id, name));
    },
    keyChanges: 0,
    async setKey(id, key) {
      // Wait for the persisted namespace before writing a newly created destination's vault key.
      await flushSave();
      await api.setKey(id, key);
      keyChanged();
      get().updateTarget(id, { hasKey: true });
    },
    async fetchStreamKey(platform, id) {
      await flushSave();
      const { login, url } = await api.fetchStreamKey(platform, id);
      keyChanged();
      const target = get().config?.targets.find((t) => t.id === id);
      // The account's server only fills a destination that has none; a URL the user set stays.
      get().updateTarget(id, {
        hasKey: true,
        ...(url && !target?.ingestUrl.trim() ? { ingestUrl: url } : {}),
      });
      return login;
    },
    async clearKey(id) {
      await flushSave();
      await api.clearKey(id);
      keyChanged();
      get().updateTarget(id, { hasKey: false });
    },
    async forgetKey(id) {
      try {
        // The native side goes by the file, and keeps a key that is still in use there.
        await flushSave();
        // Something else with it may have been deleted meanwhile, and can still come back.
        if (isHeld(id)) return;
        await api.forgetKey(id);
        if (!isHeld(id)) markSecret(id, false);
      } catch (error) {
        toast.error(errMsg(error));
      }
    },
    async refreshEncoders() {
      if (get().encoders.length > 0) return;
      set({ encodersError: false });
      encoderLoadPromise ??= api.detectEncoders();
      try {
        set({ encoders: await encoderLoadPromise });
      } catch (error) {
        console.error("Failed to detect encoders", error);
        set({ encodersError: true });
      } finally {
        encoderLoadPromise = null;
      }
    },
    obsStream: null,
    async refreshObsStream() {
      const read = ++obsReads;
      try {
        const obsStream = await api.obsStream();
        // A slow answer tells how OBS was before the ones that came first.
        if (read < newestObsRead) return;
        newestObsRead = read;
        if (!cfgOps.sameJson(obsStream, get().obsStream)) set({ obsStream });
      } catch {
        /* The last answer holds until the next read. */
      }
    },
    obs: null,
    async checkObs(force = false) {
      if (force || get().obs === null) set({ obs: "loading" });
      try {
        const r = await obs.check(force);
        publishObs(r, force);
        if (force)
          capture("obs_check_completed", {
            outcome: !r.reachable
              ? "not_reachable"
              : r.pointingAtCorneta
                ? "ok"
                : "wrong_destination",
            error_code: r.reachable
              ? r.pointingAtCorneta
                ? "none"
                : "wrong_destination"
              : r.authFailed
                ? "auth_failed"
                : normalizeErrorCode(r.error, "obs_unavailable"),
            resolution_bucket: resolutionBucket(r.width, r.height),
            fps_bucket: fpsBucket(r.fps),
          });
        return r;
      } catch (e) {
        set({
          obs: {
            reachable: false,
            pointingAtCorneta: false,
            width: 0,
            height: 0,
            fps: 0,
            error: String(e),
          },
        });
        if (force)
          capture("obs_check_completed", {
            outcome: "error",
            error_code: normalizeErrorCode(e, "obs_check_failed"),
            resolution_bucket: "unknown",
            fps_bucket: "unknown",
          });
        throw e;
      }
    },
    async runObsCheck(force = false) {
      // Background polls handle errors; explicit checks propagate them after updating shared state.
      await get()
        .checkObs(force)
        .catch(() => {});
    },
    obsEnv: null,
    async refreshObsEnv() {
      try {
        const obsEnv = await api.obsEnvironment();
        set({ obsEnv });
        return obsEnv;
      } catch {
        set({ obsEnv: null });
        return null;
      }
    },
    async moveIngestPort() {
      await flushSave();
      const config = await api.pickIngestPort();
      confirmSaved(config);
      set({ config });
      if (encoderApp(config.settings, get().obsEnv) !== "obs") return false;
      try {
        await get().configureObs();
        return true;
      } catch {
        return false;
      }
    },
    async pollObs() {
      try {
        await readObs();
      } catch {
        /* The next poll retries; an explicit check reports the failure. */
      }
    },
    async configureObs() {
      await obs.configure();
      set({ obs: null });
      // Not every caller goes on to ask it, and the screen shows the last answer until then.
      void get().pollObs();
    },
    runUploadTest() {
      if (uploadTask) return uploadTask;
      uploadTask = (async () => {
        const uploadMbps = await api.testUpload();
        set({ uploadMbps });
        try {
          localStorage.setItem(
            "corneta.upload",
            JSON.stringify({ at: Date.now(), mbps: uploadMbps }),
          );
        } catch {
          /* Storage is optional in restricted webviews. */
        }
      })().finally(() => {
        uploadTask = null;
      });
      return uploadTask;
    },
  };
});
