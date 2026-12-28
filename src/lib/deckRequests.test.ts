import { beforeEach, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import { answerDeck } from "./deckRequests";
import { useStore } from "./store";
import type { State } from "./store/types";
import type { EngineState } from "./types";

const api = vi.hoisted(() => ({ deckRequestDone: vi.fn() }));
vi.mock("./api", () => ({
  api,
  IS_TAURI: true,
  START_CANCELLED: "cancelled!",
}));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

const t = (key: string) => key;
const start = vi.fn();
const stop = vi.fn();
const engine = (state: EngineState, ingestLive = false) => ({
  snapshot: { state, startedAt: null, targets: {}, ingestLive },
});
const LIVE = "2b1f8b1e-8f5c-4a7e-9a3d-0a4a5a6b7c8d";
const ask = async (action: "start" | "stop", during: Partial<State> = {}) => {
  start.mockImplementation(async () => useStore.setState(during));
  await answerDeck({ id: "1", action, live: LIVE }, t);
  return api.deckRequestDone.mock.lastCall;
};

beforeEach(() => {
  vi.resetAllMocks();
  useStore.setState({
    ...engine("stopped"),
    config: defaultConfig(),
    stopping: false,
    obsStart: null,
    start,
    stop,
  });
});

it("starts and ends the live that the phone names, and tells what became of it", async () => {
  expect(
    await ask("start", { ...engine("starting"), obsStart: "obs-ok" }),
  ).toEqual(["1", true, undefined]);
  expect(start.mock.calls).toEqual([[{ id: LIVE }]]);
  for (const ending of ["ended", "cancelled", "another"]) {
    stop.mockResolvedValueOnce(ending);
    expect(await ask("stop")).toEqual(["1", true, ending]);
    expect(stop).toHaveBeenLastCalledWith(LIVE);
  }
});

it.each([undefined, null, "", "live"])(
  "takes nothing else for the name of a live (%s)",
  async (live) => {
    for (const action of ["start", "stop"] as const)
      await answerDeck({ id: "1", action, live }, t);
    expect(start.mock.calls).toEqual([[{ id: undefined }]]);
    expect(stop.mock.calls).toEqual([[undefined]]);
  },
);

it.each(["manual", "obs-failed", "obs-refused", "obs-elsewhere"] as const)(
  "says that the picture waits for someone at the PC (%s)",
  async (obsStart) => {
    expect(await ask("start", { ...engine("starting"), obsStart })).toEqual([
      "1",
      true,
      "needsHand",
    ]);
    expect(
      await ask("start", { ...engine("starting", true), obsStart }),
    ).toEqual(["1", true, undefined]);
  },
);

it("tells a cancelled start from one that failed", async () => {
  start.mockRejectedValueOnce(new Error("cancelled!"));
  await answerDeck({ id: "1", action: "start" }, t);
  expect(api.deckRequestDone).toHaveBeenLastCalledWith("1", true, "cancelled");

  start.mockRejectedValueOnce(new Error("port in use"));
  await answerDeck({ id: "2", action: "start" }, t);
  expect(api.deckRequestDone).toHaveBeenLastCalledWith(
    "2",
    false,
    "port in use",
  );
});

it("refuses a second live, but not the one after the live that is ending", async () => {
  useStore.setState(engine("live"));
  expect(await ask("start")).toEqual(["1", false, "deck.desktop.alreadyLive"]);
  expect(start).not.toHaveBeenCalled();

  useStore.setState({ stopping: true });
  await ask("start");
  expect(start).toHaveBeenCalledOnce();
});
