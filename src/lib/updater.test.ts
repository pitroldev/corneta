import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DownloadEvent, Update } from "@tauri-apps/plugin-updater";
import type { DirectUpdateInfo, InstallOutcome, UpdateInfo } from "./updater";

type StatusListener = (event: { payload: boolean }) => void;
type ProgressChannel = {
  onmessage: (
    event:
      | DownloadEvent
      | {
          event: "StoreProgress";
          data: { progress: number; installing: boolean };
        },
  ) => void;
};
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listen: vi.fn(),
  check: vi.fn(),
  addStep: vi.fn(),
  capture: vi.fn(),
  channels: [] as ProgressChannel[],
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: mocks.invoke,
  Channel: class {
    onmessage: ProgressChannel["onmessage"] = () => {};
    constructor() {
      mocks.channels.push(this);
    }
  },
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: mocks.listen }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: mocks.check }));
vi.mock("./telemetry", () => ({
  addStep: mocks.addStep,
  capture: mocks.capture,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const info: DirectUpdateInfo = {
  version: "0.8.0",
  notes: "Synthetic update",
  handle: { rid: 42 } as Update,
};
let updater: typeof import("./updater");

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  mocks.channels.length = 0;
  vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
  vi.stubEnv("VITE_CONTRIBUTOR", "0");
  updater = await import("./updater");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("native updater request lifecycle", () => {
  it("rejects external installers in the Store edition", async () => {
    vi.stubEnv("VITE_STORE", "1");
    await expect(updater.installUpdate(info)).rejects.toThrow("Update source");
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("deduplicates installation immediately and uses only the guarded native command", async () => {
    const request = deferred<void>();
    mocks.invoke.mockReturnValue(request.promise);
    const first = updater.installUpdate(info);
    const second = updater.installUpdate({ ...info, version: "0.9.0" });
    expect(second).toBe(first);
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(true);
    await vi.dynamicImportSettled();
    expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith("install_update", {
      rid: 42,
      onEvent: mocks.channels[0],
    });
    expect(mocks.channels).toHaveLength(1);
    expect(mocks.addStep).toHaveBeenCalledTimes(1);
    request.resolve();
    await first;
    expect(updater.useUpdate.getState().installing).toBe(false);
    expect(mocks.capture).toHaveBeenCalledExactlyOnceWith(
      "update_completed",
      expect.objectContaining({ outcome: "installed", to_version: "0.8.0" }),
    );
  });

  it("accumulates and caps download progress before switching to installer phase", async () => {
    const request = deferred<void>();
    mocks.invoke.mockReturnValue(request.promise);
    const pending = updater.installUpdate(info);
    await vi.dynamicImportSettled();
    const channel = mocks.channels[0];
    channel.onmessage({ event: "Started", data: { contentLength: 100 } });
    expect(updater.useUpdate.getState().progress).toBe(0);
    channel.onmessage({ event: "Progress", data: { chunkLength: 30 } });
    channel.onmessage({ event: "Progress", data: { chunkLength: 20 } });
    expect(updater.useUpdate.getState().progress).toBe(0.5);
    channel.onmessage({ event: "Progress", data: { chunkLength: 100 } });
    expect(updater.useUpdate.getState().progress).toBe(1);
    expect(updater.useUpdate.getState().phase).toBe("downloading");
    channel.onmessage({ event: "Finished" });
    expect(updater.useUpdate.getState()).toMatchObject({
      phase: "installing",
      progress: 1,
      installing: true,
    });
    request.resolve();
    await pending;
    expect(updater.useUpdate.getState().progress).toBeNull();
  });

  it.each([undefined, 0])(
    "keeps progress indeterminate without a positive content length (%s)",
    async (contentLength) => {
      const request = deferred<void>();
      mocks.invoke.mockReturnValue(request.promise);
      const pending = updater.installUpdate(info);
      await vi.dynamicImportSettled();
      mocks.channels[0].onmessage({
        event: "Started",
        data: { contentLength },
      });
      mocks.channels[0].onmessage({
        event: "Progress",
        data: { chunkLength: 100 },
      });
      expect(updater.useUpdate.getState().progress).toBeNull();
      request.resolve();
      await pending;
    },
  );

  it("releases a failed request, allows retry and ignores progress from the old channel", async () => {
    const first = deferred<void>();
    const second = deferred<void>();
    mocks.invoke
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const pending = updater.installUpdate(info);
    const failed = expect(pending).rejects.toThrow("synthetic failure");
    await vi.dynamicImportSettled();
    const staleChannel = mocks.channels[0];
    first.reject(new Error("synthetic failure"));
    await failed;
    expect(updater.useUpdate.getState()).toMatchObject({
      installing: false,
      progress: null,
    });
    staleChannel.onmessage({ event: "Finished" });
    expect(updater.useUpdate.getState().phase).toBe("downloading");
    const retry = updater.installUpdate(info);
    expect(retry).not.toBe(pending);
    await vi.dynamicImportSettled();
    mocks.channels[1].onmessage({
      event: "Started",
      data: { contentLength: 100 },
    });
    mocks.channels[1].onmessage({
      event: "Progress",
      data: { chunkLength: 25 },
    });
    staleChannel.onmessage({ event: "Progress", data: { chunkLength: 400 } });
    staleChannel.onmessage({ event: "Finished" });
    expect(updater.useUpdate.getState()).toMatchObject({
      phase: "downloading",
      progress: 0.25,
      installing: true,
    });
    second.resolve();
    await retry;
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
    expect(mocks.capture.mock.calls.map(([, props]) => props.outcome)).toEqual([
      "failed",
      "installed",
    ]);
  });

  it("does not clear an independent native lease when a duplicate request rejects after reload", async () => {
    updater.useUpdate.setState({ nativeInstalling: true });
    mocks.invoke.mockRejectedValue(
      new Error("another native request owns the lease"),
    );
    await expect(updater.installUpdate(info)).rejects.toThrow("native request");
    expect(updater.useUpdate.getState()).toMatchObject({
      installing: false,
      nativeInstalling: true,
    });
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(true);
    updater.useUpdate.setState({ nativeInstalling: false });
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(false);
  });

  it("does not clear the local request when a native release event arrives before invoke settles", async () => {
    const request = deferred<void>();
    mocks.invoke.mockReturnValue(request.promise);
    const pending = updater.installUpdate(info);
    updater.useUpdate.setState({ nativeInstalling: false });
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(true);
    request.resolve();
    await pending;
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(false);
  });
});

describe("native status subscriptions", () => {
  it("restores the native lease after reload, including when no update info exists", async () => {
    const stop = vi.fn();
    mocks.listen.mockResolvedValue(stop);
    mocks.invoke.mockResolvedValue(true);
    const cleanup = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    expect(mocks.listen).toHaveBeenCalledWith(
      "updater://installing",
      expect.any(Function),
    );
    expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith("update_installing");
    expect(updater.useUpdate.getState()).toMatchObject({
      info: null,
      nativeInstalling: true,
      installing: false,
      progress: null,
    });
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(true);
    cleanup();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("does not let an old query overwrite a more recent event", async () => {
    const query = deferred<boolean>();
    const stop = vi.fn();
    mocks.listen.mockResolvedValue(stop);
    mocks.invoke.mockReturnValue(query.promise);
    const cleanup = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    const listener = mocks.listen.mock.calls[0][1] as StatusListener;
    listener({ payload: true });
    query.resolve(false);
    await vi.dynamicImportSettled();
    expect(updater.useUpdate.getState().nativeInstalling).toBe(true);
    listener({ payload: false });
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(false);
    cleanup();
  });

  it("does not register a listener if cleanup wins the import race", async () => {
    const cleanup = updater.subscribeUpdateStatus();
    cleanup();
    await vi.dynamicImportSettled();
    expect(mocks.listen).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("closes a listener whose registration finishes after cleanup", async () => {
    const registration = deferred<() => void>();
    const stop = vi.fn();
    mocks.listen.mockReturnValue(registration.promise);
    const cleanup = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    expect(mocks.listen).toHaveBeenCalledTimes(1);
    cleanup();
    registration.resolve(stop);
    await vi.dynamicImportSettled();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("ignores both pending status and queued events after cleanup", async () => {
    const query = deferred<boolean>();
    const stop = vi.fn();
    mocks.listen.mockResolvedValue(stop);
    mocks.invoke.mockReturnValue(query.promise);
    const cleanup = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    cleanup();
    (mocks.listen.mock.calls[0][1] as StatusListener)({ payload: true });
    query.resolve(true);
    await vi.dynamicImportSettled();
    expect(updater.useUpdate.getState().nativeInstalling).toBe(false);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("keeps the listener usable when the initial query fails", async () => {
    const stop = vi.fn();
    mocks.listen.mockResolvedValue(stop);
    mocks.invoke.mockRejectedValue(new Error("temporary query failure"));
    const cleanup = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    (mocks.listen.mock.calls[0][1] as StatusListener)({ payload: true });
    expect(updater.useUpdate.getState().nativeInstalling).toBe(true);
    cleanup();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe("Microsoft Store updates", () => {
  const storeInfo: UpdateInfo = { source: "store", version: null, notes: "" };

  beforeEach(() => vi.stubEnv("VITE_STORE", "1"));

  it("checks only the native Store API and distinguishes an empty result from failure", async () => {
    mocks.invoke
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error("Store offline"));
    expect(await updater.checkForUpdate()).toEqual(storeInfo);
    expect(await updater.checkForUpdate()).toBeNull();
    await expect(updater.checkForUpdate()).rejects.toThrow("Store offline");
    expect(mocks.invoke.mock.calls).toEqual([
      ["check_store_update"],
      ["check_store_update"],
      ["check_store_update"],
    ]);
    expect(mocks.check).not.toHaveBeenCalled();
  });

  it("offers updates in the background without installing or reporting failures as current", async () => {
    vi.useFakeTimers();
    mocks.invoke
      .mockRejectedValueOnce(new Error("Store offline"))
      .mockResolvedValueOnce(true);
    const found = vi.fn();
    const stop = updater.scheduleUpdateChecks(found);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(found).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6 * 60 * 60 * 1000);
    expect(found).toHaveBeenCalledExactlyOnceWith(storeInfo);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(
      mocks.invoke.mock.calls.every(
        ([command]) => command === "check_store_update",
      ),
    ).toBe(true);
    stop();
  });

  it.each(["installed", "current", "cancelled"] as const)(
    "returns %s without claiming every response is an installation",
    async (outcome) => {
      mocks.invoke.mockResolvedValue(outcome);
      updater.offerUpdate(storeInfo);
      expect(await updater.installUpdate(storeInfo)).toBe(outcome);
      expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith(
        "install_store_update",
        { onEvent: mocks.channels[0] },
      );
      expect(updater.useUpdate.getState().info).toEqual(
        outcome === "cancelled" ? storeInfo : null,
      );
      expect(updater.updateBusy(updater.useUpdate.getState())).toBe(false);
      expect(mocks.capture).not.toHaveBeenCalled();
    },
  );

  it("deduplicates Store installations, forwards progress, and ignores late callbacks", async () => {
    const request = deferred<InstallOutcome>();
    mocks.invoke.mockReturnValue(request.promise);
    const first = updater.installUpdate(storeInfo);
    expect(updater.installUpdate(storeInfo)).toBe(first);
    await vi.dynamicImportSettled();
    const channel = mocks.channels[0];
    channel.onmessage({
      event: "StoreProgress",
      data: { progress: 0.4, installing: false },
    });
    expect(updater.useUpdate.getState()).toMatchObject({
      progress: 0.4,
      phase: "downloading",
      installing: true,
    });
    channel.onmessage({
      event: "StoreProgress",
      data: { progress: 0.9, installing: true },
    });
    expect(updater.useUpdate.getState()).toMatchObject({
      progress: 0.9,
      phase: "installing",
    });
    request.resolve("cancelled");
    await first;
    channel.onmessage({
      event: "StoreProgress",
      data: { progress: 1, installing: true },
    });
    expect(updater.useUpdate.getState()).toMatchObject({
      progress: null,
      installing: false,
    });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });

  it("releases UI state after failure and permits a retry", async () => {
    mocks.invoke
      .mockRejectedValueOnce(new Error("Store failure"))
      .mockResolvedValueOnce("installed");
    await expect(updater.installUpdate(storeInfo)).rejects.toThrow(
      "Store failure",
    );
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(false);
    expect(await updater.installUpdate(storeInfo)).toBe("installed");
  });

  it("restores the native installation lock after a Store WebView reload", async () => {
    mocks.listen.mockResolvedValue(vi.fn());
    mocks.invoke.mockResolvedValue(true);
    const stop = updater.subscribeUpdateStatus();
    await vi.dynamicImportSettled();
    expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith("update_installing");
    expect(updater.updateBusy(updater.useUpdate.getState())).toBe(true);
    stop();
  });

  it("rejects Store installs in direct, contributor, and browser builds", async () => {
    vi.stubEnv("VITE_STORE", "0");
    await expect(updater.installUpdate(storeInfo)).rejects.toThrow(
      "Update source",
    );
    vi.stubEnv("VITE_STORE", "1");
    vi.stubEnv("VITE_CONTRIBUTOR", "1");
    expect(await updater.checkForUpdate()).toBeNull();
    await expect(updater.installUpdate(storeInfo)).rejects.toThrow(
      "Update source",
    );
    vi.stubEnv("VITE_CONTRIBUTOR", "0");
    vi.stubGlobal("window", {});
    await expect(updater.installUpdate(storeInfo)).rejects.toThrow(
      "Update source",
    );
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});

describe("checks and boot cancellation", () => {
  it("does not contact native code in a contributor build or browser demo", async () => {
    vi.stubEnv("VITE_CONTRIBUTOR", "1");
    expect(await updater.checkForUpdate()).toBeNull();
    updater.subscribeUpdateStatus()();
    updater.scheduleUpdateChecks(vi.fn())();
    await vi.dynamicImportSettled();
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.listen).not.toHaveBeenCalled();
    vi.stubEnv("VITE_CONTRIBUTOR", "0");
    vi.stubGlobal("window", {});
    expect(await updater.checkForUpdate()).toBeNull();
    updater.subscribeUpdateStatus()();
    await vi.dynamicImportSettled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("never takes a check that failed for being up to date", async () => {
    const state = () => updater.useUpdate.getState().check;
    expect(state()).toBe("never");
    mocks.check.mockRejectedValueOnce(new Error("offline"));
    const failing = updater.checkForUpdate();
    expect(state()).toBe("busy");
    await expect(failing).rejects.toThrow("offline");
    expect(state()).toBe("failed");
    mocks.check.mockResolvedValueOnce(null);
    expect(await updater.checkForUpdate()).toBeNull();
    expect(state()).toBe("current");
  });

  it("normalizes missing release notes", async () => {
    const handle = { rid: 42, version: "0.8.0" };
    mocks.check.mockResolvedValueOnce(handle);
    expect(await updater.checkForUpdate()).toEqual({
      version: "0.8.0",
      notes: "",
      handle,
    });
    expect(updater.useUpdate.getState().check).toBe("found");
  });

  it("stays silent when a scheduled check fails", async () => {
    vi.useFakeTimers();
    mocks.check.mockRejectedValue(new Error("offline"));
    const found = vi.fn();
    const stop = updater.scheduleUpdateChecks(found);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(mocks.check).toHaveBeenCalledTimes(1);
    expect(found).not.toHaveBeenCalled();
    expect(updater.useUpdate.getState().check).toBe("failed");
    stop();
  });

  it("cancels a queued boot check before any request", async () => {
    vi.useFakeTimers();
    const found = vi.fn();
    const cleanup = updater.scheduleUpdateChecks(found);
    cleanup();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(found).not.toHaveBeenCalled();
  });

  it("does not publish a boot result after cleanup while the request was pending", async () => {
    vi.useFakeTimers();
    const result = deferred<Update>();
    const found = vi.fn();
    mocks.check.mockReturnValue(result.promise);
    const cleanup = updater.scheduleUpdateChecks(found);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(mocks.check).toHaveBeenCalledTimes(1);
    cleanup();
    result.resolve(info.handle);
    await vi.advanceTimersByTimeAsync(0);
    expect(found).not.toHaveBeenCalled();
  });
});

describe("a check the user asked for", () => {
  const handle = (version: string) =>
    ({ rid: 7, version, close: vi.fn().mockResolvedValue(undefined) }) as never;

  it("offers what it finds, and forgets a version that was withdrawn", async () => {
    const found = handle("0.8.0");
    mocks.check.mockResolvedValueOnce(found);
    await updater.checkNow();
    expect(updater.useUpdate.getState()).toMatchObject({
      check: "found",
      info: { version: "0.8.0" },
    });
    mocks.check.mockResolvedValueOnce(null);
    await updater.checkNow();
    expect(updater.useUpdate.getState()).toMatchObject({
      check: "current",
      info: null,
    });
    expect((found as { close: unknown }).close).toHaveBeenCalledTimes(1);
  });

  it("does not throw when it fails, and keeps what was found before", async () => {
    mocks.check.mockResolvedValueOnce(handle("0.8.0"));
    await updater.checkNow();
    mocks.check.mockRejectedValueOnce(new Error("offline"));
    await updater.checkNow();
    expect(updater.useUpdate.getState()).toMatchObject({
      check: "failed",
      info: { version: "0.8.0" },
    });
  });

  it("leaves the version being installed in place", async () => {
    mocks.check.mockResolvedValueOnce(handle("0.8.0"));
    await updater.checkNow();
    updater.useUpdate.setState({ nativeInstalling: true });
    mocks.check.mockResolvedValueOnce(null);
    await updater.checkNow();
    expect(updater.useUpdate.getState().info?.version).toBe("0.8.0");
  });
});

describe("proactive update offers", () => {
  const handle = (version: string) =>
    ({
      rid: 7,
      version,
      close: vi.fn().mockResolvedValue(undefined),
    }) as unknown as Update;
  const offer = (version: string): DirectUpdateInfo => ({
    version,
    notes: "",
    handle: handle(version),
  });

  function stubStorage() {
    const stored = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
  }

  function stubAttention(attended: boolean) {
    vi.stubGlobal("document", {
      visibilityState: attended ? "visible" : "hidden",
      hasFocus: () => attended,
    });
  }

  it("checks again every six hours until cleanup", async () => {
    vi.useFakeTimers();
    mocks.check.mockResolvedValue(null);
    const cleanup = updater.scheduleUpdateChecks(vi.fn());
    await vi.advanceTimersByTimeAsync(20_000);
    expect(mocks.check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(6 * 60 * 60 * 1000);
    expect(mocks.check).toHaveBeenCalledTimes(2);
    cleanup();
    await vi.advanceTimersByTimeAsync(12 * 60 * 60 * 1000);
    expect(mocks.check).toHaveBeenCalledTimes(2);
  });

  it("keeps a dismissal for the same version and shows a newer one", () => {
    const first = offer("0.12.0");
    updater.offerUpdate(first);
    updater.useUpdate.getState().dismiss();
    const again = offer("0.12.0");
    updater.offerUpdate(again);
    expect(updater.useUpdate.getState()).toMatchObject({
      info: first,
      dismissed: true,
    });
    expect(again.handle.close).toHaveBeenCalled();
    const newer = offer("0.13.0");
    updater.offerUpdate(newer);
    expect(updater.useUpdate.getState()).toMatchObject({
      info: newer,
      dismissed: false,
    });
    expect(first.handle.close).toHaveBeenCalled();
  });

  it("leaves the offer being installed in place", () => {
    const current = offer("0.12.0");
    updater.offerUpdate(current);
    updater.useUpdate.setState({ nativeInstalling: true });
    const newer = offer("0.13.0");
    updater.offerUpdate(newer);
    expect(updater.useUpdate.getState().info).toBe(current);
    expect(current.handle.close).not.toHaveBeenCalled();
  });

  it("notifies once per version, and only after the live ends", async () => {
    stubStorage();
    stubAttention(false);
    await updater.announceUpdate("0.12.0", true);
    expect(mocks.invoke).not.toHaveBeenCalled();
    await updater.announceUpdate("0.12.0", false);
    await updater.announceUpdate("0.12.0", false);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledWith("notify_update_available", {
      version: "0.12.0",
    });
    await updater.announceUpdate("0.13.0", false);
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });

  it("leaves an attended window to the banner", async () => {
    stubStorage();
    stubAttention(true);
    await updater.announceUpdate("0.12.0", false);
    stubAttention(false);
    await updater.announceUpdate("0.12.0", false);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});
