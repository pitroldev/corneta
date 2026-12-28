import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type { AppConfig } from "./types";
import type { useStore as Store } from "./store";

const api = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  obsCheck: vi.fn(),
  obsStream: vi.fn(),
  obsAutoconfigure: vi.fn(),
  start: vi.fn(),
  pickIngestPort: vi.fn(),
  subscribeConfigChanged: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("store OBS persistence barrier", () => {
  let store: typeof Store;
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.resetModules();
    ({ useStore: store } = await import("./store"));
    store.setState({ config: defaultConfig(), loaded: true });
    api.obsCheck.mockResolvedValue({
      reachable: true,
      pointingAtCorneta: true,
      width: 1920,
      height: 1080,
      fps: 60,
    });
    api.obsAutoconfigure.mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(["checkObs", "configureObs"] as const)(
    "%s waits for password edits queued during an earlier save",
    async (action) => {
      const finish: (() => void)[] = [];
      let persistedPassword = "";
      api.saveConfig.mockImplementation(
        (config: AppConfig) =>
          new Promise((resolve) => {
            finish.push(() => {
              persistedPassword = config.settings.obsPassword;
              resolve(config);
            });
          }),
      );
      store.getState().setSettings({ obsPassword: "synthetic-first" });
      const request = store.getState()[action]();
      await vi.waitFor(() => expect(finish).toHaveLength(1));
      store.getState().setSettings({ obsPassword: "synthetic-latest" });
      finish[0]();
      await vi.waitFor(() => expect(finish).toHaveLength(2));
      expect(api.obsCheck).not.toHaveBeenCalled();
      expect(api.obsAutoconfigure).not.toHaveBeenCalled();
      finish[1]();
      await request;
      expect(persistedPassword).toBe("synthetic-latest");
      expect(
        action === "checkObs" ? api.obsCheck : api.obsAutoconfigure,
      ).toHaveBeenCalledOnce();
    },
  );

  it("blocks explicit OBS actions after a failed save, keeps background polls handled, and recovers after saving", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.saveConfig.mockRejectedValueOnce(new Error("synthetic disk failure"));
    store.getState().setSettings({ obsPassword: "synthetic-new" });
    await expect(store.getState().checkObs(true)).rejects.toThrow(
      "corneta:obs-config-save-failed",
    );
    await expect(store.getState().configureObs()).rejects.toThrow(
      "corneta:obs-config-save-failed",
    );
    await expect(store.getState().runObsCheck()).resolves.toBeUndefined();
    expect(api.obsCheck).not.toHaveBeenCalled();
    expect(api.obsAutoconfigure).not.toHaveBeenCalled();
    expect(store.getState().obs).not.toBe("loading");
    api.saveConfig.mockImplementation(async (config: AppConfig) => config);
    store.getState().setSettings({ obsPassword: "synthetic-retry" });
    await expect(store.getState().checkObs(true)).resolves.toMatchObject({
      reachable: true,
    });
    expect(api.obsCheck).toHaveBeenCalledOnce();
  });

  it("tells how OBS is as soon as it was pointed here", async () => {
    await store.getState().configureObs();
    await vi.waitFor(() =>
      expect(store.getState().obs).toMatchObject({ reachable: true }),
    );
  });

  it("accepts a confirmed config from another window after a failed local save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let receive!: (config: AppConfig) => void;
    api.subscribeConfigChanged.mockImplementation((callback) => {
      receive = callback;
      return () => {};
    });
    store.getState().bindConfigSync();
    api.saveConfig.mockRejectedValueOnce(new Error("synthetic disk failure"));
    store.getState().setSettings({ obsPassword: "synthetic-unsaved" });
    await expect(store.getState().checkObs()).rejects.toThrow(
      "corneta:obs-config-save-failed",
    );
    receive({ ...defaultConfig(), revision: 42 });
    await expect(store.getState().checkObs()).resolves.toMatchObject({
      reachable: true,
    });
    expect(api.obsCheck).toHaveBeenCalledOnce();
  });

  it.each([
    ["obs", true, true],
    ["obs", false, false],
    ["streamlabs", true, false],
    ["other", true, false],
  ] as const)(
    "tells only OBS about a new port (%s, OBS answers: %s)",
    async (encoderApp, answers, told) => {
      const config = defaultConfig();
      Object.assign(config.settings, { encoderApp, obsManual: true });
      store.setState({ config });
      const moved = structuredClone(config);
      moved.ingest.port = 1936;
      moved.settings.obsManual = false;
      api.pickIngestPort.mockResolvedValue(moved);
      if (!answers)
        api.obsAutoconfigure.mockRejectedValue(new Error("synthetic silence"));
      await expect(store.getState().moveIngestPort()).resolves.toBe(told);
      expect(api.obsAutoconfigure).toHaveBeenCalledTimes(
        encoderApp === "obs" ? 1 : 0,
      );
      expect(store.getState().config!.ingest.port).toBe(1936);
      expect(api.start).not.toHaveBeenCalled();
    },
  );

  it("keeps the newest reading of OBS when an older one answers late", async () => {
    const { promise, resolve } = deferred<unknown>();
    api.obsStream.mockReturnValueOnce(promise);
    api.obsStream.mockResolvedValueOnce({ kbps: 15_000 });
    const older = store.getState().refreshObsStream();
    await store.getState().refreshObsStream();
    resolve({ kbps: 6_000 });
    await older;
    expect(store.getState().obsStream?.kbps).toBe(15_000);
  });
});
