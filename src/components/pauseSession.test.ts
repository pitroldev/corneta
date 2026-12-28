import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { I18n } from "../lib/i18n";
import { defaultConfig } from "../lib/factory";
import { ENTER_PATIENCE_MS, RETURN_PATIENCE_MS } from "../lib/livePause";
import type {
  AppSettings,
  EngineSnapshot,
  TargetState,
  TargetStatus,
} from "../lib/types";

const { engine, picture, said, takenBack } = vi.hoisted(() => ({
  engine: vi.fn(async (_on: boolean) => {}),
  picture: vi.fn(async () => ""),
  said: vi.fn(),
  takenBack: vi.fn(),
}));
vi.mock("../lib/api", () => ({
  api: { setForceBrb: engine, getLivePausePicture: picture },
}));
vi.mock("../lib/idle", () => ({ runWhenIdle: (task: () => void) => task() }));
vi.mock("../lib/toast", () => {
  const say = (kind: string) => (text: string) => {
    said(kind, text);
    return text;
  };
  return {
    toast: { success: say("success"), info: say("info"), error: say("error") },
    useToasts: { getState: () => ({ dismiss: takenBack }) },
  };
});
vi.mock("../lib/store", async () => {
  const { create } = await import("zustand");
  return {
    useStore: create(() => ({
      snapshot: { state: "stopped", startedAt: null, targets: {} },
      config: null,
      chatLogin: {},
    })),
  };
});
const { comeBack, switchPause, takeBreak, usePause } =
  await import("./pauseSession");
const { useStore } = await import("../lib/store");

const t = ((key: string, vars?: { names: string }) =>
  vars ? `${key} (${vars.names})` : key) as I18n["t"];
/** The engine speaks. */
const tell = (
  states: Record<string, TargetState>,
  more: Partial<EngineSnapshot> = {},
  vertical?: string,
) =>
  useStore.setState({
    snapshot: {
      state: "live",
      startedAt: 1,
      ingestLive: true,
      targets: Object.fromEntries(
        Object.entries(states).map(([name, state]) => [
          name,
          {
            targetId: name,
            name,
            state,
            verticalFeed: name === vertical,
          } as TargetStatus,
        ]),
      ),
      ...more,
    },
  });
const pausedSince = (brbSince: number) => ({ forcedBrb: true, brbSince });
const pausedFor = () => performance.now() - usePause.getState().since!;

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000 });
  useStore.setState({ config: defaultConfig() });
});
afterEach(() => {
  useStore.setState({
    snapshot: { state: "stopped", startedAt: null, targets: {} },
  });
  vi.clearAllMocks();
  vi.useRealTimers();
});

it("asks the engine once, however many clicks come before it answers", async () => {
  tell({ A: "live" });
  const clicks = [takeBreak(t), takeBreak(t), comeBack(t)];
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" }, pausedSince(1_000));
  await Promise.all(clicks);
  expect(engine.mock.calls).toEqual([[true]]);
  expect(said.mock.calls).toEqual([["success", "golive.brb.toast.on"]]);
});

it("lets the streamer go only when no platform hears them", async () => {
  tell({ A: "live", B: "live" });
  const pause = takeBreak(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "live", B: "live" }, pausedSince(1_000));
  tell({ A: "brb", B: "live" }, pausedSince(1_000));
  await vi.advanceTimersByTimeAsync(400);
  expect(said).not.toHaveBeenCalled();
  tell({ A: "brb", B: "brb" }, pausedSince(1_000));
  await pause;
  expect(said.mock.calls).toEqual([["success", "golive.brb.toast.on"]]);
});

it.each([
  ["B", { A: "brb", B: "live" }, "info", "golive.brb.toast.onBut (B)"],
  ["nobody", { A: "live", B: "live" }, "error", "golive.brb.toast.notOn"],
] as const)(
  "says where the pause screen did not get to (all but %s)",
  async (_, states, kind, text) => {
    tell({ A: "live", B: "live" });
    const pause = takeBreak(t);
    await vi.advanceTimersByTimeAsync(0);
    tell(states, pausedSince(1_000));
    await vi.advanceTimersByTimeAsync(ENTER_PATIENCE_MS);
    tell(states, pausedSince(1_000));
    await pause;
    expect(said.mock.calls).toEqual([[kind, text]]);
  },
);

it("does not let the streamer go while nothing is confirmed", async () => {
  tell({ A: "reconnecting", B: "reconnecting" });
  const pause = takeBreak(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "reconnecting", B: "reconnecting" }, pausedSince(1_000));
  await vi.advanceTimersByTimeAsync(60_000);
  tell({ A: "reconnecting", B: "reconnecting" }, pausedSince(1_000));
  await vi.advanceTimersByTimeAsync(0);
  expect(said).not.toHaveBeenCalled();
  tell({ A: "brb", B: "reconnecting" }, pausedSince(1_000));
  await pause;
  expect(said.mock.calls).toEqual([["info", "golive.brb.toast.onWait (B)"]]);
});

it("takes back what it said as soon as that may be false", async () => {
  const pauseAll = async () => {
    tell({ A: "live", B: "live" });
    const pause = takeBreak(t);
    await vi.advanceTimersByTimeAsync(0);
    tell({ A: "brb", B: "brb" }, pausedSince(1_000));
    await pause;
  };
  const on = "golive.brb.toast.on";
  await pauseAll();
  tell({ A: "brb", B: "brb" }, pausedSince(1_000));
  expect(takenBack).not.toHaveBeenCalled();
  tell({ A: "brb", B: "reconnecting" }, pausedSince(1_000));
  expect(takenBack).toHaveBeenCalledExactlyOnceWith(on);
  tell({ A: "brb", B: "brb" }, pausedSince(1_000));
  expect(takenBack).toHaveBeenCalledOnce();

  stopped();
  takenBack.mockClear();
  await pauseAll();
  tell({ A: "brb", B: "brb" });
  expect(takenBack).toHaveBeenCalledExactlyOnceWith(on);
});

it("says nothing of a pause that was called off", async () => {
  tell({ A: "live" });
  const pause = switchPause(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "live" }, pausedSince(1_000));
  const back = switchPause(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "live" });
  await pause;
  expect(engine.mock.calls).toEqual([[true], [false]]);
  expect(said).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2_000);
  tell({ A: "live" });
  await back;
  expect(said.mock.calls).toEqual([["success", "golive.brb.toast.back"]]);
});

it("names who goes on hearing the streamer", async () => {
  tell({ A: "live", B: "live" }, {}, "B");
  const pause = takeBreak(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb", B: "live" }, pausedSince(1_000), "B");
  await pause;
  expect(said).toHaveBeenCalledWith("info", "golive.brb.toast.onBut (B)");
});

it("calls the streamer back only when the picture is", async () => {
  tell({ A: "brb" }, pausedSince(500));
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" });
  await vi.advanceTimersByTimeAsync(9_000);
  expect(said).not.toHaveBeenCalled();
  tell({ A: "live" });
  await back;
  expect(said.mock.calls).toEqual([["success", "golive.brb.toast.back"]]);
  expect(usePause.getState()).toMatchObject({ since: null, asked: null });
});

it("tells why the engine refused, and takes another try", async () => {
  tell({ A: "brb" }, pausedSince(500));
  engine.mockRejectedValueOnce(new Error("no answer"));
  await comeBack(t);
  expect(said.mock.calls).toEqual([["error", "no answer"]]);
  expect(usePause.getState().asked).toBeNull();
  expect(pausedFor()).toBe(500);
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "live" });
  tell({ A: "live" });
  await back;
  expect(engine).toHaveBeenCalledTimes(2);
});

it("says that the pause screen stayed", async () => {
  tell({ A: "brb" }, pausedSince(500));
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" });
  await vi.advanceTimersByTimeAsync(RETURN_PATIENCE_MS);
  tell({ A: "brb" });
  await back;
  expect(said.mock.calls).toEqual([["error", "golive.brb.stuck.title"]]);
});

it("says that OBS has no picture to come back to", async () => {
  tell({ A: "brb" }, { ...pausedSince(500), ingestLive: false });
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" }, { ingestLive: false });
  await back;
  expect(said.mock.calls).toEqual([["error", "golive.brb.toast.noPicture"]]);
});

it("keeps quiet about a way back that another pause cut short", async () => {
  tell({ A: "brb" }, pausedSince(500));
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(3_000);
  tell({ A: "brb" });
  tell({ A: "brb" }, pausedSince(3_000));
  await back;
  expect(said).not.toHaveBeenCalled();
  expect(pausedFor()).toBe(1_000);
});

it("counts the same time when the clock of the computer is set in the middle", async () => {
  tell({ A: "brb" }, pausedSince(500));
  const back = comeBack(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" });
  for (const hours of [2, -4]) {
    vi.setSystemTime(Date.now() + hours * 3_600_000);
    tell({ A: "brb" });
    await vi.advanceTimersByTimeAsync(0);
    expect(pausedFor()).toBe(500);
  }
  // Neither is that the time the picture had to come back.
  expect(said).not.toHaveBeenCalled();
  tell({ A: "live" });
  await back;
  expect(said.mock.calls).toEqual([["success", "golive.brb.toast.back"]]);
});

it("takes back what it said about the platforms once it is no longer all of them", async () => {
  tell({ A: "live", B: "live", C: "live" });
  const pause = takeBreak(t);
  await vi.advanceTimersByTimeAsync(0);
  const paused = pausedSince(1_000);
  tell({ A: "brb", B: "live", C: "reconnecting" }, paused);
  // What was said before this pause left with it.
  takenBack.mockClear();
  await vi.advanceTimersByTimeAsync(ENTER_PATIENCE_MS);
  tell({ A: "brb", B: "live", C: "reconnecting" }, paused);
  await pause;
  const text = "golive.brb.toast.onBut (B)";
  expect(said.mock.calls).toEqual([["info", text]]);
  expect(takenBack).not.toHaveBeenCalled();
  tell({ A: "brb", B: "live", C: "live" }, paused);
  expect(takenBack).toHaveBeenCalledExactlyOnceWith(text);
});

it("pauses and comes back on one key, which waits for the picture", async () => {
  tell({ A: "live" });
  const pause = switchPause(t);
  await vi.advanceTimersByTimeAsync(0);
  expect(engine.mock.calls).toEqual([[true]]);
  tell({ A: "brb" }, pausedSince(1_000));
  await pause;
  const back = switchPause(t);
  await vi.advanceTimersByTimeAsync(0);
  tell({ A: "brb" });
  // Pressed again before the picture is back: it must not pause a second time.
  await switchPause(t);
  expect(engine.mock.calls).toEqual([[true], [false]]);
  tell({ A: "live" });
  await back;
  expect(said.mock.calls).toEqual([
    ["success", "golive.brb.toast.on"],
    ["success", "golive.brb.toast.back"],
  ]);
});

const stopped = () =>
  useStore.setState({
    snapshot: { state: "stopped", startedAt: null, targets: {} },
  });
const look = (settings: Partial<AppSettings>) =>
  useStore.setState(({ config }) => ({
    config: { ...config!, settings: { ...config!.settings, ...settings } },
  }));

it("shows the picture of the pause that the engine loaded", async () => {
  picture.mockResolvedValueOnce("first");
  tell({ A: "live" });
  await vi.advanceTimersByTimeAsync(0);
  const first = "data:image/jpeg;base64,first";
  expect(usePause.getState().screen).toBe(first);
  tell({ A: "brb" }, pausedSince(1_000));
  await vi.advanceTimersByTimeAsync(0);
  expect(usePause.getState().screen).toBe(first);
  expect(picture).toHaveBeenCalledOnce();

  // Of a video, it may only be ready later on.
  stopped();
  tell({ A: "live" });
  await vi.advanceTimersByTimeAsync(0);
  expect(usePause.getState().screen).toBeNull();
  picture.mockResolvedValueOnce("second");
  tell({ A: "brb" }, pausedSince(1_000));
  await vi.advanceTimersByTimeAsync(0);
  expect(usePause.getState().screen).toBe("data:image/jpeg;base64,second");
});

it("never shows the pause screen of the live before", async () => {
  let answer!: (picture: string) => void;
  picture.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  tell({ A: "live" });
  stopped();
  picture.mockResolvedValueOnce("new");
  tell({ A: "live" });
  await vi.advanceTimersByTimeAsync(0);
  answer("old");
  await vi.advanceTimersByTimeAsync(0);
  expect(usePause.getState().screen).toBe("data:image/jpeg;base64,new");
});

it("draws the pause as it was when the live began", () => {
  look({ channelLook: { color: "#ff4fa3", name: "Nina" } });
  tell({ A: "live" }, { state: "starting" });
  const began = { color: "#ff4fa3", letters: "full", name: "Nina" };
  expect(usePause.getState().drawn).toEqual(began);
  look({ channelLook: { color: "#2fd6c3", name: "Nina" } });
  tell({ A: "live" });
  tell({ A: "brb" }, pausedSince(1_000));
  expect(usePause.getState().drawn).toEqual(began);

  stopped();
  look({ channelLook: {} });
  tell({ A: "live" });
  expect(usePause.getState().drawn).toBeNull();
  // A file of the streamer's own is not drawn.
  stopped();
  look({ brbSlateKind: "image" });
  tell({ A: "live" });
  expect(usePause.getState().drawn).toBeUndefined();
});
