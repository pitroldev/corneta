import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountPlatform } from "../platforms";
import { defaultConfig, makeTarget } from "./factory";
import type { useStore as Store } from "./store";
import type { State } from "./store/types";
import type {
  AppConfig,
  AppSettings,
  EngineSnapshot,
  EngineState,
  ObsAnswer,
  ObsCheck,
  RehearsalObs,
  RehearsalReport,
} from "./types";

const api = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  setKey: vi.fn(),
  subscribe: vi.fn(),
  obsCheck: vi.fn(),
  obsStream: vi.fn(),
  obsAutoconfigure: vi.fn(),
  obsSetStream: vi.fn(),
  obsEnvironment: vi.fn(),
  openObs: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  runRehearsal: vi.fn(),
  cancelRehearsal: vi.fn(),
  subscribeRehearsal: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

function deferred<Value = void>() {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

const HERE: ObsCheck = {
  reachable: true,
  pointingAtCorneta: true,
  width: 1920,
  height: 1080,
  fps: 60,
};
const ELSEWHERE = { ...HERE, pointingAtCorneta: false };
const OPENING = { ...ELSEWHERE, width: 0, height: 0, fps: 0 };
const SILENT = { ...OPENING, reachable: false };

let store: typeof Store;
/** Speaks for the engine, about the live that was asked for last unless told otherwise. */
let tell: (
  state: EngineState,
  operationId?: string | null,
  more?: Partial<EngineSnapshot>,
) => void;
const now = (): State => store.getState();
const settle = (patch: Partial<AppSettings>) => {
  const config = now().config!;
  store.setState({
    config: { ...config, settings: { ...config.settings, ...patch } },
  });
};
/** Somebody signs in to an account, whoever was there before. */
const signIn = (id: AccountPlatform) =>
  store.setState(({ chatLogin, signIns }) => ({
    chatLogin: { ...chatLogin, [id]: { state: "connected" } },
    signIns: { ...signIns, [id]: signIns[id] + 1 },
  }));
/** What OBS was told: `true` to start, `false` to stop. */
const orders = () => api.obsSetStream.mock.calls.map(([start]) => start);
/** Long enough for everything that waits for nothing. */
const breathe = () => vi.advanceTimersByTimeAsync(0);

beforeEach(async () => {
  vi.resetAllMocks();
  vi.resetModules();
  ({ useStore: store } = await import("./store"));
  // A live that one test leaves waiting must not wake up in the next.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  store.setState({ config: defaultConfig(), loaded: true });
  settle({ encoderApp: "obs", autoStartObs: true });
  api.saveConfig.mockImplementation(async (config: AppConfig) => config);
  api.obsCheck.mockResolvedValue(HERE);
  api.obsEnvironment.mockResolvedValue({ installed: true, running: true });
  api.obsSetStream.mockResolvedValue("done");
  api.subscribeRehearsal.mockReturnValue(() => {});
  api.subscribe.mockImplementation((hear) => {
    tell = (state, operationId = now().lastOperationId, more) =>
      hear({ state, startedAt: null, targets: {}, operationId, ...more });
    return () => {};
  });
  now().bindEngine((key) => key);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("asking for a live", () => {
  it("answers every click, shortcut and phone with the same live", async () => {
    const { promise, resolve } = deferred();
    api.start.mockReturnValue(promise);
    const one = now().start();
    expect(now().entering).toBe(true);
    await vi.waitFor(() => expect(api.start).toHaveBeenCalledOnce());
    const id = now().lastOperationId;
    const two = now().start();
    resolve();
    tell("starting");
    expect(now().entering).toBe(false);
    await Promise.all([one, two, now().start()]);
    tell("live");
    await now().start();
    expect(api.start).toHaveBeenCalledOnce();
    expect(now().lastOperationId).toBe(id);
  });

  it("waits for the last live to end", async () => {
    await now().start();
    tell("live");
    const { promise, resolve } = deferred();
    api.stop.mockReturnValue(promise);
    const last = now().lastOperationId;
    const stopped = now().stop();
    const started = now().start();
    expect(now()).toMatchObject({ entering: true, stopping: false });
    await breathe();
    expect(api.start).toHaveBeenCalledOnce();
    tell("stopped", last);
    resolve();
    await Promise.all([stopped, started]);
    expect(api.start).toHaveBeenCalledTimes(2);
    expect(api.stop.mock.calls).toEqual([[last]]);
    expect(orders()).toEqual([true, false, true]);
  });

  it("waits for every live before it, not only the last one asked to end", async () => {
    await now().start();
    tell("live");
    const last = now().lastOperationId;
    const { promise, resolve } = deferred();
    api.stop.mockReturnValueOnce(promise);
    const stopped = now().stop();
    const cancelled = now().start().catch(String);
    await now().stop();
    const started = now().start();
    await breathe();
    expect(api.start).toHaveBeenCalledOnce();
    tell("stopped", last);
    resolve();
    await Promise.all([stopped, cancelled, started]);
    expect(api.start).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])(
    "ends with a cancel while something is prepared for it (prepared: %s)",
    async (prepared) => {
      const { promise, resolve } = deferred<boolean>();
      let wanted = () => true;
      const started = now().start({
        prepare: (still) => {
          wanted = still;
          return promise;
        },
      });
      const outcome = started.then(
        () => "given up",
        (error: Error) => error.message,
      );
      await breathe();
      expect(wanted()).toBe(true);
      await now().stop();
      expect(now().entering).toBe(false);
      expect(wanted()).toBe(false);
      expect(await outcome).toBe("cancelled");
      resolve(prepared);
      await breathe();
      expect(api.start).not.toHaveBeenCalled();
      expect(now().refusal).toBeNull();
      expect(orders()).toEqual([]);
    },
  );

  it("tells whoever asked for it of a cancel while the engine is still at it", async () => {
    const { promise, reject } = deferred();
    api.start.mockReturnValue(promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(api.start).toHaveBeenCalledOnce());
    tell("starting");
    api.stop.mockReturnValue(deferred().promise);
    void now().stop();
    await cancelled;
    reject(new Error("synthetic silence"));
    await breathe();
    expect(now().refusal).toBeNull();
  });

  it("takes nothing from the start that comes after its cancel", async () => {
    const { promise, resolve } = deferred<boolean>();
    const cancelled = now()
      .start({ prepare: () => promise })
      .catch(String);
    await breathe();
    await now().stop();
    api.start.mockReturnValue(deferred().promise);
    void now().start();
    expect(await cancelled).toContain("cancelled");
    resolve(true);
    await breathe();
    expect(now()).toMatchObject({ entering: true, refusal: null });
  });

  it.each<[string, (on: string, off: string) => unknown, boolean]>([
    ["the title", () => now().setSettings({ streamTitle: "a" }), true],
    ["the port", () => now().setIngest({ port: 1940 }), true],
    [
      "a platform left out",
      (_, off) => now().updateTarget(off, { ingestUrl: "rtmp://other/app" }),
      true,
    ],
    ["an account left out", () => signIn("kick"), true],
    ["another profile", () => now().addProfile((n) => `${n}`), false],
    ["a platform", (_, off) => now().toggleTarget(off), false],
    [
      "a server",
      (on) => now().updateTarget(on, { ingestUrl: "rtmp://other/app" }),
      false,
    ],
    ["a key", (on) => now().setKey(on, "synthetic"), false],
    ["the account that opens it", () => signIn("youtube"), false],
    [
      "who opens it",
      () => now().setSettings({ youtubeAutoLive: false }),
      false,
    ],
  ])(
    "goes where GO LIVE saw it go, whatever changes while it is prepared (%s)",
    async (_, change, goes) => {
      const [youtube, twitch] = (["youtube", "twitch"] as const).map(
        makeTarget,
      );
      store.setState(({ config, chatLogin }) => ({
        config: {
          ...config!,
          targets: [
            { ...youtube, hasKey: true },
            { ...twitch, enabled: false },
          ],
        },
        chatLogin: { ...chatLogin, youtube: { state: "connected" } },
      }));
      settle({ youtubeAutoLive: true });
      const { promise, resolve } = deferred<boolean>();
      const started = now()
        .start({ prepare: () => promise })
        .catch(String);
      await breathe();
      await change(youtube.id, twitch.id);
      resolve(true);
      await started;
      expect(api.start).toHaveBeenCalledTimes(goes ? 1 : 0);
      expect(now()).toMatchObject({
        entering: goes,
        refusal: goes ? null : "golive.error.changed",
      });
      expect(orders()).toEqual(goes ? [true] : []);
    },
  );

  it("is on its way until the engine tells about it, even if its command answers first", async () => {
    await now().start();
    expect(now()).toMatchObject({ entering: true, obsStart: "obs-ok" });
    tell("starting");
    expect(now().entering).toBe(false);
  });

  it.each([200, 5_000])(
    "goes on when the engine runs it in spite of its answer (told after %s ms)",
    async (after) => {
      vi.useFakeTimers();
      api.start.mockRejectedValueOnce(new Error("synthetic silence"));
      const answer = now()
        .start()
        .then(() => "entered", String);
      await vi.advanceTimersByTimeAsync(after);
      tell("starting");
      expect(now()).toMatchObject({ refusal: null, entering: false });
      await vi.advanceTimersByTimeAsync(1_000);
      expect(await answer).toContain(after < 400 ? "entered" : "silence");
      expect(orders()).toEqual(after < 400 ? [true] : []);
      const id = now().lastOperationId;
      tell("live");
      await now().start();
      expect(api.start).toHaveBeenCalledOnce();
      expect(await now().stop()).toBe("ended");
      expect(api.stop.mock.calls).toEqual([[id]]);
    },
  );

  it("is given up when nobody could prepare it", async () => {
    await now().start({ prepare: async () => false });
    expect(api.start).not.toHaveBeenCalled();
    expect(now()).toMatchObject({ entering: false, refusal: null });
    // What it left behind is out of the way of the next one.
    await now().start();
    expect(api.start).toHaveBeenCalledOnce();
  });

  it.each([
    ["the save", 1],
    ["the second try of a save that failed", 2],
  ] as const)("ends with a cancel during %s", async (_, saves) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { promise, resolve } = deferred<AppConfig>();
    api.saveConfig.mockReset();
    if (saves === 2)
      api.saveConfig.mockRejectedValueOnce(new Error("synthetic disk failure"));
    api.saveConfig.mockReturnValueOnce(promise);
    now().setSettings({ streamTitle: "a" });
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(api.saveConfig).toHaveBeenCalledTimes(saves));
    await now().stop();
    resolve(now().config!);
    await cancelled;
    expect(api.start).not.toHaveBeenCalled();
  });

  it("says why it failed, unless the engine already did", async () => {
    vi.useFakeTimers();
    api.start.mockRejectedValueOnce(new Error("synthetic refusal"));
    const refused = now().start().catch(String);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await refused).toContain("synthetic refusal");
    expect(now()).toMatchObject({
      entering: false,
      refusal: "synthetic refusal",
    });

    api.start.mockRejectedValueOnce(new Error("synthetic refusal"));
    const failed = now().start().catch(String);
    expect(now().refusal).toBeNull();
    await vi.advanceTimersByTimeAsync(100);
    tell("error");
    await vi.advanceTimersByTimeAsync(1_000);
    await failed;
    expect(now().refusal).toBeNull();
    expect(now().snapshot.state).toBe("error");
  });

  it("keeps the rehearsal it was refused for on screen", async () => {
    vi.useFakeTimers();
    api.runRehearsal.mockReturnValue(deferred().promise);
    void now().runRehearsal();
    await vi.advanceTimersByTimeAsync(0);
    api.start.mockRejectedValue(new Error("a rehearsal is running"));
    const refused = now().start().catch(String);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await refused).toContain("a rehearsal is running");
    expect(now()).toMatchObject({ rehearsing: true, refusal: null });
  });
});

describe("ending a live", () => {
  it("is asked of the engine once, however many times it is asked for", async () => {
    await now().start();
    tell("live");
    const { promise, resolve } = deferred();
    api.stop.mockReturnValue(promise);
    const one = now().stop();
    const two = now().stop();
    expect(now().stopping).toBe(true);
    resolve();
    await Promise.all([one, two]);
    expect(api.stop).toHaveBeenCalledOnce();
    expect(now()).toMatchObject({ stopping: false, unseenReport: true });
    await now().stop();
    expect(api.stop).toHaveBeenCalledOnce();
  });

  it("can be asked for again after it failed", async () => {
    await now().start();
    tell("live");
    api.stop.mockRejectedValueOnce(new Error("synthetic silence"));
    await expect(now().stop()).rejects.toThrow("synthetic silence");
    expect(now().stopping).toBe(false);
    await now().stop();
    expect(api.stop).toHaveBeenCalledTimes(2);
  });

  it("can be asked for again while the engine runs a start that it answered as failed", async () => {
    const { promise, reject } = deferred();
    api.start.mockReturnValueOnce(promise);
    const started = now().start().catch(String);
    await vi.waitFor(() => expect(api.start).toHaveBeenCalledOnce());
    tell("starting");
    api.stop.mockRejectedValueOnce(new Error("synthetic silence"));
    await expect(now().stop()).rejects.toThrow("synthetic silence");
    reject(new Error("synthetic failure"));
    await started;
    await now().stop();
    expect(api.stop).toHaveBeenCalledTimes(2);
  });

  it("tells a live that was on the air from one that never got there", async () => {
    expect(await now().stop()).toBe("cancelled");
    await now().start();
    tell("starting");
    const { promise, resolve } = deferred();
    api.stop.mockReturnValueOnce(promise);
    const caught = now().stop();
    // The picture arrives before the engine hears of the cancel.
    tell("live");
    resolve();
    expect(await caught).toBe("ended");
    expect(now().unseenReport).toBe(true);

    store.setState({ unseenReport: false });
    await now().start();
    tell("starting");
    expect(await now().stop()).toBe("cancelled");
    expect(await now().stop()).toBe("cancelled");
    expect(now().unseenReport).toBe(false);
  });

  it("stands for a start that the engine was not asked for yet, whatever the engine would say", async () => {
    api.stop.mockRejectedValue(new Error("synthetic silence"));
    const { promise, resolve } = deferred<boolean>();
    const started = now()
      .start({ prepare: () => promise })
      .catch(String);
    await breathe();
    expect(await now().stop()).toBe("cancelled");
    expect(api.stop).not.toHaveBeenCalled();
    resolve(true);
    expect(await started).toContain("cancelled");
    expect(api.start).not.toHaveBeenCalled();
  });

  it("stands even when the engine fails to do it, so OBS is not started for it", async () => {
    vi.useFakeTimers();
    api.obsCheck.mockResolvedValue(ELSEWHERE);
    api.obsSetStream.mockResolvedValueOnce("elsewhere");
    await now().start();
    tell("starting");
    api.stop.mockRejectedValueOnce(new Error("synthetic silence"));
    await expect(now().stop()).rejects.toThrow("synthetic silence");
    api.obsCheck.mockResolvedValue(HERE);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(orders()).toEqual([true, false]);
    await now().stop();
    expect(api.stop).toHaveBeenCalledTimes(2);
  });

  it("goes by the news of the engine when its answer is lost", async () => {
    vi.useFakeTimers();
    await now().start();
    tell("live");
    const last = now().lastOperationId;
    api.stop.mockReturnValue(deferred().promise);
    const stopped = now().stop();
    const started = now().start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(api.start).toHaveBeenCalledOnce();
    tell("stopped", last);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await stopped).toBe("ended");
    await started;
    expect(api.start).toHaveBeenCalledTimes(2);
  });

  it("says so when the engine does not end it, and can be asked for again", async () => {
    vi.useFakeTimers();
    await now().start();
    tell("live");
    api.stop.mockReturnValueOnce(deferred().promise);
    const stopped = now().stop().catch(String);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await stopped).toContain("golive.stop.silent");
    expect(now().stopping).toBe(false);
    const again = now().stop();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await again).toBe("ended");
  });

  it("only ends the live it was asked for by name", async () => {
    const [phone, late, other] = [1, 2, 3].map(
      (n) => `2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8${n}`,
    );
    // It overtook its own start, which the engine will refuse.
    expect(await now().stop(late)).toBe("cancelled");
    expect(api.stop.mock.calls).toEqual([[late]]);

    await now().start({ id: phone });
    expect(api.start).toHaveBeenLastCalledWith(phone, undefined);
    // Another phone asks for a live while this one is on its way.
    await now().start({ id: other });
    tell("live");
    expect(await now().stop(late)).toBe("another");
    expect(now()).toMatchObject({ stopping: false, unseenReport: false });
    expect(orders()).toEqual([true]);
    expect(await now().stop(other)).toBe("ended");
    expect(api.stop).toHaveBeenLastCalledWith(phone);
    expect(await now().stop(phone)).toBe("ended");
    expect(api.stop).toHaveBeenCalledTimes(3);
  });

  it("lets OBS end its stream first, but not for long", async () => {
    vi.useFakeTimers();
    await now().start();
    tell("live");
    await now().stop();
    const told = api.obsSetStream.mock.invocationCallOrder[1];
    expect(told).toBeLessThan(api.stop.mock.invocationCallOrder[0]);

    await now().start();
    tell("live");
    api.obsSetStream.mockReturnValue(deferred<ObsAnswer>().promise);
    const stopped = now().stop();
    await vi.advanceTimersByTimeAsync(1_400);
    expect(api.stop).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(200);
    expect(api.stop).toHaveBeenCalledTimes(2);
    await stopped;
  });

  it("does not wait for an OBS that never answers when the start is cancelled", async () => {
    api.obsSetStream.mockReturnValue(deferred<ObsAnswer>().promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(orders()).toEqual([true]));
    await now().stop();
    await cancelled;
    expect(api.stop).toHaveBeenCalledOnce();
  });

  it("does not let late news of the last live touch the next one", async () => {
    await now().start();
    tell("live");
    const last = now().lastOperationId!;
    await now().stop();
    const { promise, resolve } = deferred();
    api.start.mockReturnValueOnce(promise);
    const started = now().start();
    const next = now().lastOperationId;
    tell("stopped", last);
    expect(now()).toMatchObject({ entering: true, lastOperationId: next });
    resolve();
    await started;
    expect(now().obsStart).toBe("obs-ok");
    tell("live", last);
    expect(now().snapshot.operationId).toBe(last);
    expect(now().snapshot.state).toBe("stopped");
    tell("live");
    expect(now().snapshot).toMatchObject({ state: "live", operationId: next });
  });

  it("does not let late news bring back a live that ended", async () => {
    await now().start();
    tell("live");
    await now().stop();
    tell("stopped");
    tell("live");
    expect(now().snapshot.state).toBe("stopped");
  });

  it("ends a live that began before this window opened", async () => {
    const id = "2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8d";
    tell("live", id);
    expect(now().lastOperationId).toBe(id);
    expect(await now().stop()).toBe("ended");
    expect(now().unseenReport).toBe(true);
    expect(api.stop).toHaveBeenCalledWith(id);
    expect(orders()).toEqual([false]);
  });
});

describe("the summary of the live that ended", () => {
  const HOUR = 3_600_000;
  /** On the air for this long, which is what the news of the engine say. */
  const aired = (hours = 2, more: Partial<EngineSnapshot> = {}) => ({
    startedAt: Date.now() - hours * HOUR,
    ...more,
  });

  it("stays however the live was ended, with the report still to be seen", async () => {
    settle({ streamTitle: " Rumo ao Radiante " });
    await now().start();
    const on = aired();
    tell("live", undefined, { ...on, recording: true });
    expect(now().ended).toBeNull();
    // The button, the shortcut and the phone ask for the same stop; the engine may also end it alone.
    tell("stopped");
    expect(now()).toMatchObject({
      unseenReport: true,
      ended: {
        airedAt: on.startedAt,
        title: "Rumo ao Radiante",
        recorded: true,
        dropped: false,
      },
    });
    now().closeEnded();
    expect(now().ended).toBeNull();
  });

  it("is not called new again by the stop that answers after it was seen", async () => {
    await now().start();
    tell("live", undefined, aired());
    const { promise, resolve } = deferred();
    api.stop.mockReturnValueOnce(promise);
    const stopped = now().stop();
    await breathe();
    tell("stopped");
    store.setState({ unseenReport: false });
    resolve();
    await stopped;
    expect(now().unseenReport).toBe(false);
    expect(now().ended).not.toBeNull();
  });

  it("knows a live that fell from one that somebody ended", async () => {
    await now().start();
    tell("live", undefined, aired());
    tell("error", undefined, { dropped: true });
    expect(now()).toMatchObject({
      unseenReport: true,
      ended: { dropped: true, wayBack: false },
    });
    now().offerWayBack(true);
    expect(now().ended!.wayBack).toBe(true);
    now().offerWayBack(false);
    expect(now().ended!.wayBack).toBe(false);
    // The way back is never to a live that somebody ended.
    await now().start();
    tell("live", undefined, aired());
    tell("stopped");
    now().offerWayBack(true);
    expect(now().ended!.wayBack).toBe(false);
  });

  it("is not left by a start that never went live, nor by a rehearsal", async () => {
    await now().start();
    tell("starting", undefined, aired(0));
    tell("stopped");
    expect(now().ended).toBeNull();
    api.runRehearsal.mockResolvedValue({});
    await now().runRehearsal();
    expect(now().ended).toBeNull();
  });

  it("gives its place to the next live, whoever begins it, and to a rehearsal", async () => {
    const end = async () => {
      await now().start();
      tell("live", undefined, aired());
      tell("stopped");
      expect(now().ended).not.toBeNull();
    };
    await end();
    const started = now().start();
    expect(now().ended).toBeNull();
    await started;
    await end();
    // Another window, or a phone, may begin it.
    tell("starting", "2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8d");
    expect(now().ended).toBeNull();
    tell("stopped", "2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8d");
    await end();
    api.runRehearsal.mockResolvedValue({});
    const tried = now().runRehearsal();
    expect(now().ended).toBeNull();
    await tried;
  });

  it("does not show up over a live that was asked for before that one ended", async () => {
    await now().start();
    tell("live", undefined, aired());
    const last = now().lastOperationId;
    const { promise, resolve } = deferred();
    api.stop.mockReturnValueOnce(promise);
    const stopped = now().stop();
    const started = now().start();
    await breathe();
    tell("stopped", last);
    expect(now()).toMatchObject({
      entering: true,
      ended: null,
      unseenReport: true,
    });
    resolve();
    await Promise.all([stopped, started]);
    expect(now().ended).toBeNull();
  });

  it("is the one of the last live when two end in a row", async () => {
    for (const hours of [3, 1]) {
      await now().start();
      const on = aired(hours);
      tell("live", undefined, on);
      tell("stopped");
      expect(now().ended!.airedAt).toBe(on.startedAt);
    }
  });
});

describe("the OBS of a live", () => {
  it("keeps nobody waiting for an answer that never comes", async () => {
    vi.useFakeTimers();
    api.obsSetStream.mockReturnValueOnce(deferred<ObsAnswer>().promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.advanceTimersByTimeAsync(0);
    tell("starting");
    await now().stop();
    await cancelled;
    const started = now().start();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(orders()).toEqual([true]);
    await vi.advanceTimersByTimeAsync(1_000);
    await started;
    expect(orders()).toEqual([true, false, true]);
  });

  it("gets no order once the picture arrives, not even one that already waits its turn", async () => {
    vi.useFakeTimers();
    const { promise, resolve } = deferred<ObsAnswer>();
    api.obsSetStream.mockReturnValueOnce(promise);
    void now().start();
    await vi.advanceTimersByTimeAsync(0);
    tell("starting");
    const pointed = now().pointObsAndStream();
    const resumed = now().resumeObsStream();
    tell("starting", undefined, { ingestLive: true });
    resolve("elsewhere");
    await Promise.all([pointed, resumed]);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(orders()).toEqual([true]);
  });

  it("says that it refused to go back to a live", async () => {
    await now().start();
    tell("live");
    api.obsSetStream.mockResolvedValue("refused");
    await expect(now().resumeObsStream()).rejects.toThrow(
      "golive.start.refused",
    );
  });

  it("names its live in every order, for the engine to tell a late one", async () => {
    await now().start();
    tell("live");
    const id = now().lastOperationId;
    await now().stop();
    expect(api.obsSetStream.mock.calls).toEqual([
      [true, id],
      [false, id],
    ]);
  });

  it.each([true, false])(
    "is asked how it is instead of trusting the last answer (reachable now: %s)",
    async (reachable) => {
      settle({ obsManual: true });
      store.setState({ obs: { ...ELSEWHERE, reachable: !reachable } });
      api.obsCheck.mockResolvedValue({ ...HERE, reachable });
      await now().start();
      expect(now().obsStart).toBe(reachable ? "obs-ok" : "manual");
      expect(orders()).toEqual(reachable ? [true] : []);
    },
  );

  it("is opened when closed, and pointed here only when asked", async () => {
    vi.useFakeTimers();
    api.obsSetStream
      .mockRejectedValueOnce(new Error("synthetic silence"))
      .mockResolvedValueOnce("elsewhere");
    api.obsEnvironment.mockResolvedValue({ installed: true, running: false });
    api.obsCheck.mockResolvedValue(ELSEWHERE);
    const started = now().start();
    await vi.advanceTimersByTimeAsync(0);
    expect(now().obsStart).toBe("opening");
    await vi.advanceTimersByTimeAsync(1_000);
    await started;
    expect(now()).toMatchObject({ obsStart: "obs-elsewhere", obs: ELSEWHERE });
    expect(api.openObs).toHaveBeenCalledOnce();
    expect(api.obsAutoconfigure).not.toHaveBeenCalled();

    tell("starting");
    await now().pointObsAndStream();
    expect(api.obsAutoconfigure).toHaveBeenCalledOnce();
    expect(orders()).toEqual([true, true, true]);
    expect(now().obsStart).toBe("obs-ok");
  });

  it.each([
    ["silent", SILENT],
    ["still opening", OPENING],
    ["pointed here and still opening", { ...OPENING, pointingAtCorneta: true }],
    ["aimed somewhere else", ELSEWHERE],
  ])("starts by itself once it can, after being %s", async (_, before) => {
    vi.useFakeTimers();
    api.obsCheck.mockResolvedValue(before);
    if (before.width) api.obsSetStream.mockResolvedValueOnce("elsewhere");
    else api.obsSetStream.mockRejectedValueOnce(new Error("synthetic silence"));
    await now().start();
    tell("starting");
    expect(now().obsStart).toBe(before.width ? "obs-elsewhere" : "obs-failed");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(orders()).toEqual([true]);

    api.obsCheck.mockResolvedValue(HERE);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(orders()).toEqual([true, true]);
    expect(now().obsStart).toBe("obs-ok");
  });

  it.each<[string, ObsCheck, boolean, boolean]>([
    ["nothing", HERE, true, false],
    ["a read without the size of its picture", OPENING, true, false],
    ["a read that got no answer", SILENT, true, false],
    ["it was closed and opened", SILENT, false, true],
    ["it was aimed somewhere else and back", ELSEWHERE, true, true],
  ])(
    "is asked again for what it refused only when it may answer otherwise (%s)",
    async (_, between, running, again) => {
      vi.useFakeTimers();
      api.obsSetStream.mockResolvedValue("refused");
      await now().start();
      tell("starting");
      expect(now().obsStart).toBe("obs-refused");

      api.obsCheck.mockResolvedValue(between);
      api.obsEnvironment.mockResolvedValue({ installed: true, running });
      await vi.advanceTimersByTimeAsync(2_000);
      expect(orders()).toEqual([true]);
      api.obsCheck.mockResolvedValue(HERE);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(orders()).toEqual(again ? [true, true] : [true]);
      expect(now().obsStart).toBe("obs-refused");
    },
  );

  it("hears a button and the watch that solve the same thing only once", async () => {
    vi.useFakeTimers();
    api.obsCheck.mockResolvedValue(ELSEWHERE);
    api.obsSetStream.mockResolvedValueOnce("elsewhere");
    await now().start();
    tell("starting");
    api.obsAutoconfigure.mockImplementation(async () => {
      api.obsCheck.mockResolvedValue(HERE);
    });
    const { promise, resolve } = deferred<ObsAnswer>();
    api.obsSetStream.mockReturnValue(promise);
    const pointed = now().pointObsAndStream();
    await vi.advanceTimersByTimeAsync(6_000);
    resolve("done");
    await pointed;
    await vi.advanceTimersByTimeAsync(6_000);
    expect(orders()).toEqual([true, true]);
  });

  it.each([
    [
      "the picture arrives",
      () => tell("starting", undefined, { ingestLive: true }),
    ],
    ["the live is cancelled", () => void now().stop()],
    ["the engine ends it", () => tell("error")],
  ])("is left alone once %s", async (_, over) => {
    vi.useFakeTimers();
    api.obsCheck.mockResolvedValue(SILENT);
    api.obsSetStream.mockRejectedValueOnce(new Error("synthetic silence"));
    await now().start();
    tell("starting");
    await vi.advanceTimersByTimeAsync(4_000);
    over();
    await vi.advanceTimersByTimeAsync(2_000);
    api.obsCheck.mockClear();
    api.obsCheck.mockResolvedValue(HERE);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.obsCheck).not.toHaveBeenCalled();
    expect(orders().filter(Boolean)).toHaveLength(1);
  });

  it("is not started again when the picture arrives while it is read", async () => {
    vi.useFakeTimers();
    api.obsCheck.mockResolvedValue(SILENT);
    api.obsSetStream.mockRejectedValueOnce(new Error("synthetic silence"));
    await now().start();
    tell("starting");
    const { promise, resolve } = deferred<ObsCheck>();
    api.obsCheck.mockReturnValue(promise);
    await vi.advanceTimersByTimeAsync(2_000);
    tell("starting", undefined, { ingestLive: true });
    resolve(HERE);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(orders()).toEqual([true]);
    expect(now().obsStart).toBe("obs-failed");
  });

  it("does not tell the next live what it answered to the last", async () => {
    const { promise, resolve } = deferred<ObsCheck>();
    api.obsSetStream.mockResolvedValueOnce("refused");
    api.obsCheck.mockReturnValueOnce(promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(api.obsCheck).toHaveBeenCalledOnce());
    await now().stop();
    await cancelled;
    api.start.mockReturnValue(deferred().promise);
    void now().start();
    resolve(HERE);
    await breathe();
    expect(now().obsStart).toBeNull();
  });

  it("is read, and never started, for a streamer who starts it alone", async () => {
    vi.useFakeTimers();
    settle({ autoStartObs: false });
    api.obsCheck.mockResolvedValue(SILENT);
    await now().start();
    tell("starting");
    expect(now().obsStart).toBe("manual");
    api.obsCheck.mockResolvedValue(HERE);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(now().obs).toEqual(HERE);
    tell("live");
    await now().stop();
    expect(orders()).toEqual([]);
  });

  it("does not start for a live that was cancelled before it answered", async () => {
    settle({ obsManual: true });
    const { promise, resolve } = deferred<ObsCheck>();
    api.obsCheck.mockReturnValue(promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(api.obsCheck).toHaveBeenCalledOnce());
    // Stopping the engine may take a while, and OBS can answer in the middle of it.
    const stopping = deferred();
    api.stop.mockReturnValue(stopping.promise);
    const stopped = now().stop();
    await cancelled;
    resolve(HERE);
    await breathe();
    stopping.resolve();
    await stopped;
    expect(orders()).toEqual([false]);
  });

  it("is told to stop only after the start in flight ends", async () => {
    const { promise, resolve } = deferred<ObsAnswer>();
    api.obsSetStream.mockReturnValueOnce(promise);
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(orders()).toEqual([true]));
    const stopped = now().stop();
    await breathe();
    expect(orders()).toEqual([true]);
    resolve("done");
    await Promise.all([cancelled, stopped]);
    await vi.waitFor(() => expect(orders()).toEqual([true, false]));
  });

  it("does not get a start that was cancelled while it waited its turn", async () => {
    // OBS takes its time to end the stream of the last live.
    const { promise, resolve } = deferred<ObsAnswer>();
    await now().start();
    api.obsSetStream.mockReturnValueOnce(promise);
    await now().stop();
    const cancelled = expect(now().start()).rejects.toThrow("cancelled");
    await vi.waitFor(() => expect(api.start).toHaveBeenCalledTimes(2));
    await now().stop();
    await cancelled;
    resolve("done");
    await vi.waitFor(() => expect(orders()).toEqual([true, false, false]));
  });

  it.each(["streamlabs", "other"] as const)(
    "is never told anything when the picture comes from another program (%s)",
    async (encoderApp) => {
      settle({ encoderApp });
      await now().start();
      expect(now().obsStart).toBe("manual");
      tell("live");
      // What is chosen in the middle of a live only counts for the next one.
      settle({ encoderApp: "obs" });
      await now().stop();
      expect(orders()).toEqual([]);
    },
  );

  it.each([{ encoderApp: "streamlabs" }, { autoStartObs: false }] as const)(
    "ends its stream along with the live it was started for, after %o",
    async (patch) => {
      await now().start();
      tell("live");
      settle(patch);
      await now().stop();
      expect(orders()).toEqual([true, false]);
    },
  );

  it.each([
    ["the engine ended it", () => tell("error"), [true]],
    ["it was cancelled", () => now().stop(), [true, false]],
  ] as const)(
    "does not start when it is only pointed here after %s",
    async (_, over, told) => {
      const { promise, resolve } = deferred();
      api.obsAutoconfigure.mockReturnValue(promise);
      api.obsSetStream.mockResolvedValueOnce("elsewhere");
      await now().start();
      tell("starting");
      const pointed = now().pointObsAndStream();
      await vi.waitFor(() => expect(api.obsAutoconfigure).toHaveBeenCalled());
      await over();
      resolve();
      await pointed;
      expect(orders()).toEqual(told);
    },
  );

  it("only complains that it could not be pointed here to a live that goes on", async () => {
    await now().start();
    tell("starting");
    api.obsAutoconfigure.mockRejectedValueOnce(new Error("synthetic refusal"));
    await expect(now().pointObsAndStream()).rejects.toThrow("synthetic");

    const { promise, reject } = deferred();
    api.obsAutoconfigure.mockReturnValue(promise);
    const pointed = now().pointObsAndStream();
    await now().stop();
    reject(new Error("synthetic refusal"));
    await expect(pointed).resolves.toBeUndefined();
  });

  it("is looked at again when it no longer sends the picture here", async () => {
    tell("live", "2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8d");
    await now().resumeObsStream();
    expect(api.obsCheck).not.toHaveBeenCalled();
    api.obsSetStream.mockResolvedValue("elsewhere");
    api.obsCheck.mockResolvedValue(ELSEWHERE);
    await now().resumeObsStream();
    expect(now().obs).toEqual(ELSEWHERE);
  });
});

describe("rehearsing", () => {
  const report = (
    obs: RehearsalObs = "started",
    patch: Partial<RehearsalReport> = {},
  ): RehearsalReport => ({
    id: api.runRehearsal.mock.lastCall?.[0] ?? "answered",
    phase: "waitingObs",
    obs,
    signalArrived: false,
    hasAudio: false,
    secondsLeft: 8,
    targets: [],
    cancelled: false,
    ...patch,
  });
  const done = report("started", { phase: "done", signalArrived: true });
  /** Speaks for the engine while a rehearsal runs. */
  let hear: (report: RehearsalReport) => void;
  beforeEach(() => {
    api.subscribeRehearsal.mockImplementation((callback) => {
      hear = callback;
      return () => {};
    });
  });

  it("answers a second click with the rehearsal that already runs", async () => {
    const { promise, resolve } = deferred<RehearsalReport>();
    api.runRehearsal.mockReturnValue(promise);
    const one = now().runRehearsal();
    const two = now().runRehearsal();
    await vi.waitFor(() => expect(api.runRehearsal).toHaveBeenCalledOnce());
    expect(now().rehearsing).toBe(true);
    const [id] = api.runRehearsal.mock.calls[0];
    await now().cancelRehearsal();
    expect(api.cancelRehearsal.mock.calls).toEqual([[id]]);
    expect(now().rehearsing).toBe(true);
    resolve(done);
    expect(await one).toEqual({ rehearsal: done, stands: true });
    expect(await two).toEqual(await one);
    expect(now()).toMatchObject({ rehearsing: false, rehearsal: done });
    await now().cancelRehearsal();
    expect(api.cancelRehearsal).toHaveBeenCalledOnce();
  });

  it("can be cancelled before the engine hears of it, and asked for again", async () => {
    const { promise, resolve } = deferred<AppConfig>();
    api.saveConfig.mockReturnValueOnce(promise);
    now().setSettings({ streamTitle: "a" });
    const cancelled = now().runRehearsal();
    await now().cancelRehearsal();
    expect(now().rehearsing).toBe(false);
    const second = deferred<RehearsalReport>();
    api.runRehearsal.mockReturnValue(second.promise);
    const again = now().runRehearsal();
    resolve(now().config!);
    expect(await cancelled).toBeNull();
    expect(now().rehearsing).toBe(true);
    second.resolve(done);
    expect(await again).toMatchObject({ rehearsal: done });
    expect(api.runRehearsal).toHaveBeenCalledOnce();
    expect(api.cancelRehearsal).not.toHaveBeenCalled();
    expect(now()).toMatchObject({ rehearsing: false, rehearsal: done });
  });

  it("ends with its last report when the answer of the engine is lost", async () => {
    vi.useFakeTimers();
    api.runRehearsal.mockReturnValue(deferred().promise);
    const running = now().runRehearsal();
    await vi.advanceTimersByTimeAsync(0);
    // The one before this only tells its end now.
    hear({ ...done, id: "last" });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(now()).toMatchObject({ rehearsing: true, rehearsal: null });
    // A cancel may come before anything else is told about it.
    const over = report("notAsked", { phase: "done", cancelled: true });
    hear(over);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await running).toEqual({ rehearsal: over, stands: true });
    expect(now()).toMatchObject({ rehearsing: false, rehearsal: over });
  });

  it("tries what was changed while the settings were being saved", async () => {
    const [first, second] = [deferred(), deferred()];
    const saved: AppConfig["mode"][] = [];
    for (const { promise } of [first, second])
      api.saveConfig.mockImplementationOnce(async (config: AppConfig) => {
        await promise;
        saved.push(config.mode);
        return config;
      });
    api.runRehearsal.mockResolvedValue(done);
    now().setMode("hybrid");
    const running = now().runRehearsal();
    await breathe();
    now().setMode("passthrough");
    first.resolve();
    await breathe();
    expect(saved).toEqual(["hybrid"]);
    expect(api.runRehearsal).not.toHaveBeenCalled();
    second.resolve();
    expect(await running).toMatchObject({ stands: true });
    expect(saved).toEqual(["hybrid", "passthrough"]);
  });

  it("leaves nothing on screen when it fails", async () => {
    const { promise, reject } = deferred<RehearsalReport>();
    api.runRehearsal.mockReturnValue(promise);
    const failed = expect(now().runRehearsal()).rejects.toThrow("no ingest");
    await vi.waitFor(() => expect(api.runRehearsal).toHaveBeenCalledOnce());
    hear(report("notAsked", { phase: "starting" }));
    // Closing the last result does not hide the rehearsal that runs now.
    now().clearRehearsal();
    expect(now().rehearsal).not.toBeNull();
    reject(new Error("no ingest"));
    await failed;
    expect(now()).toMatchObject({ rehearsing: false, rehearsal: null });
  });

  it("never tries settings other than the ones on screen", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.saveConfig.mockRejectedValue(new Error("synthetic disk failure"));
    now().setMode("passthrough");
    await expect(now().runRehearsal()).rejects.toThrow("config_save_failed");
    expect(api.runRehearsal).not.toHaveBeenCalled();
    expect(now().rehearsing).toBe(false);

    api.saveConfig.mockImplementation(async (config: AppConfig) => config);
    api.runRehearsal.mockResolvedValue(done);
    await now().runRehearsal();
    expect(api.saveConfig.mock.lastCall![0].mode).toBe("passthrough");
    expect(api.runRehearsal).toHaveBeenCalledOnce();
  });

  it("waits for the last live to end and for its OBS to stop", async () => {
    vi.useFakeTimers();
    await now().start();
    tell("live");
    const [engine, obs] = [deferred(), deferred<ObsAnswer>()];
    api.stop.mockReturnValue(engine.promise);
    api.obsSetStream.mockReturnValue(obs.promise);
    api.runRehearsal.mockResolvedValue(done);
    const stopped = now().stop();
    const rehearsed = now().runRehearsal();
    engine.resolve();
    await vi.advanceTimersByTimeAsync(2_000);
    await stopped;
    expect(api.runRehearsal).not.toHaveBeenCalled();
    obs.resolve("done");
    await rehearsed;
    expect(api.runRehearsal).toHaveBeenCalledOnce();
  });

  it("follows what the streamer does in OBS while it waits for that", async () => {
    vi.useFakeTimers();
    const { promise, resolve } = deferred<RehearsalReport>();
    api.runRehearsal.mockReturnValue(promise);
    const running = now().runRehearsal();
    await vi.advanceTimersByTimeAsync(0);
    const looks = async (one: RehearsalReport, times = 1) => {
      api.obsCheck.mockClear();
      for (let i = 0; i < times; i++) {
        hear(one);
        await vi.advanceTimersByTimeAsync(500);
      }
      return api.obsCheck.mock.calls.length;
    };
    expect(await looks(report("notAsked"))).toBe(0);
    expect(await looks(report("elsewhere"), 8)).toBe(2);
    expect(await looks(report("started"), 8)).toBe(1);
    resolve(done);
    await running;
  });

  it.each<[string, () => unknown, boolean]>([
    ["nothing", () => {}, true],
    ["the title", () => now().setSettings({ streamTitle: "a" }), true],
    ["the quality", () => now().setMode("passthrough"), false],
    ["the port", () => now().setIngest({ port: 1940 }), false],
    [
      "the program",
      () => now().setSettings({ encoderApp: "streamlabs" }),
      false,
    ],
    [
      "who opens the live",
      () =>
        store.setState(({ chatLogin }) => ({
          chatLogin: { ...chatLogin, youtube: { state: "connected" } },
        })),
      false,
    ],
    [
      "a platform",
      () => now().toggleTarget(now().config!.targets[0].id),
      false,
    ],
    [
      "a key",
      () => now().setKey(now().config!.targets[0].id, "synthetic"),
      false,
    ],
  ])(
    "only counts after %s changed if it still says how the live goes",
    async (_what, change, stands) => {
      const { config } = now();
      store.setState({
        config: {
          ...config!,
          // Another key for a destination that already had one looks the same in the settings.
          targets: config!.targets.map((one) => ({ ...one, hasKey: true })),
          settings: { ...config!.settings, youtubeAutoLive: true },
        },
      });
      const { promise, resolve } = deferred<RehearsalReport>();
      api.runRehearsal.mockReturnValue(promise);
      const running = now().runRehearsal();
      await vi.waitFor(() => expect(api.runRehearsal).toHaveBeenCalledOnce());
      change();
      await breathe();
      resolve(done);
      expect(await running).toEqual({ rehearsal: done, stands });
      expect(now().rehearsing).toBe(false);
      expect(now().rehearsal).toEqual(stands ? done : null);
    },
  );
});
