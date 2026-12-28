import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type { ObsStream } from "./types";

const api = vi.hoisted(() => ({
  obsCheck: vi.fn(),
  obsStream: vi.fn(),
  obsEnvironment: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

const page = Object.assign(new EventTarget(), {
  hidden: false,
  hasFocus: (): boolean => true,
});
const view = new EventTarget();

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.resetAllMocks();
  Object.assign(page, { hidden: false, hasFocus: () => true });
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", view);
  api.obsCheck.mockResolvedValue({
    reachable: true,
    pointingAtCorneta: true,
    width: 1920,
    height: 1080,
    fps: 60,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const sending = (kbps: number): ObsStream => ({
  width: 1920,
  height: 1080,
  fps: 60,
  videoCodec: "h264",
  kbps,
  encoder: "nvenc",
  x264Preset: null,
  audioKbps: 160,
  smartTranscodes: [],
});

async function watching() {
  const { useStore } = await import("./store");
  const { watchObs } = await import("./useObsWatch");
  useStore.setState({ config: defaultConfig(), loaded: true });
  api.obsStream.mockResolvedValue(sending(6000));
  const stop = watchObs();
  await vi.advanceTimersByTimeAsync(0);
  return { stop, seen: () => useStore.getState().obsStream };
}

it("reads a new bitrate when someone comes back from OBS, though the picture is the same", async () => {
  const { stop, seen } = await watching();
  expect(seen()?.kbps).toBe(6000);
  api.obsStream.mockResolvedValue(sending(15_000));
  view.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  expect(seen()?.kbps).toBe(15_000);
  stop();
});

it("keeps reading while OBS is used beside this window, and rests while nobody can have changed it", async () => {
  const { stop, seen } = await watching();
  const first = api.obsStream.mock.calls.length;
  await vi.advanceTimersByTimeAsync(12_000);
  expect(api.obsStream).toHaveBeenCalledTimes(first);

  page.hasFocus = () => false;
  const before = seen();
  await vi.advanceTimersByTimeAsync(6_000);
  expect(api.obsStream).toHaveBeenCalledTimes(first + 1);
  // The same answer must not redraw what counts with it.
  expect(seen()).toBe(before);

  stop();
  await vi.advanceTimersByTimeAsync(60_000);
  view.dispatchEvent(new Event("focus"));
  expect(api.obsStream).toHaveBeenCalledTimes(first + 1);
});

it("asks for nothing while the window is hidden", async () => {
  const { stop } = await watching();
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  api.obsCheck.mockClear();
  api.obsStream.mockClear();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(api.obsCheck).not.toHaveBeenCalled();
  expect(api.obsStream).not.toHaveBeenCalled();
  stop();
});
