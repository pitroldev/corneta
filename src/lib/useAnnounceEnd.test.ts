import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EndedLive } from "./endedLive";
import { useStore } from "./store";
import type { LiveSummary } from "./types";
import { announceEnds, openReportOf } from "./useAnnounceEnd";

const { listLives, action } = vi.hoisted(() => ({
  listLives: vi.fn(),
  action: vi.fn(),
}));
vi.mock("./api", () => ({
  api: { listLives },
  IS_TAURI: true,
  START_CANCELLED: "",
}));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
vi.mock("./toast", () => ({ toast: { action } }));

const HOUR = 3_600_000;
const ended = (over: Partial<EndedLive> = {}): EndedLive => ({
  id: "this",
  airedAt: 10 * HOUR,
  airedMs: 2 * HOUR,
  endedAt: 12 * HOUR,
  title: "Rumo ao Radiante",
  platforms: [],
  recorded: false,
  dropped: false,
  wayBack: false,
  ...over,
});
const report = (id: string) => ({ id }) as LiveSummary;
const t = (key: string) => key;

describe("the notice of the end", () => {
  let onLiveScreen = true;
  let stop = () => {};
  beforeEach(() => {
    vi.resetAllMocks();
    useStore.setState({ ended: null, navRequest: null });
    onLiveScreen = true;
    stop = announceEnds(() => ({ t, onLiveScreen }));
  });
  afterEach(() => stop());

  it("is not given to whoever has the summary in front of them", () => {
    useStore.setState({ ended: ended() });
    expect(action).not.toHaveBeenCalled();
  });

  it("takes whoever is on another screen to the summary, once", () => {
    onLiveScreen = false;
    useStore.setState({ ended: ended() });
    useStore.setState({ unseenReport: false });
    expect(action.mock.calls.map(([text, label]) => [text, label])).toEqual([
      ["golive.toast.stopped", "golive.toast.stopped.summary"],
    ]);
    action.mock.calls[0][2]();
    expect(useStore.getState().navRequest).toBe("golive");
  });

  it("is all that a live too short for a summary leaves, on any screen", () => {
    useStore.setState({ ended: ended({ airedMs: 20_000 }) });
    expect(action.mock.calls.map(([, label]) => label)).toEqual([
      "golive.toast.stopped.action",
    ]);
  });

  it("is left to the one of a live that fell", () => {
    onLiveScreen = false;
    useStore.setState({ ended: ended({ dropped: true }) });
    expect(action).not.toHaveBeenCalled();
  });
});

it("opens the report of that live, or the list while there is none", async () => {
  const last = report("last");
  const opened = async (lives: Promise<LiveSummary[]>) => {
    useStore.setState({ reportRequest: null, navRequest: null });
    listLives.mockReturnValueOnce(lives);
    await openReportOf(ended(), t);
    const { reportRequest, navRequest } = useStore.getState();
    return { reportRequest, navRequest };
  };
  expect(
    await opened(Promise.resolve([report("next"), report("this"), last])),
  ).toEqual({ reportRequest: "this", navRequest: "reports" });
  const list = { reportRequest: null, navRequest: "reports" };
  expect(await opened(Promise.resolve([last]))).toEqual(list);
  expect(await opened(Promise.reject(new Error("synthetic")))).toEqual(list);
});
