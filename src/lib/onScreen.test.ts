import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "./factory";
import type { AppConfig, AppSettings, ChatMessage } from "./types";

const api = vi.hoisted(() => ({
  saveConfig: vi.fn(),
  subscribeHighlight: vi.fn(),
  overlayStart: vi.fn(),
  overlayStatus: vi.fn(),
  overlayClearHighlight: vi.fn(),
}));
vi.mock("./api", () => ({ api, IS_TAURI: true, START_CANCELLED: "cancelled" }));
vi.mock("./telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));
import { bindOnScreen } from "./onScreen";
import { useStore } from "./store";
import { useToasts } from "./toast";

const message = { id: "m1", author: "ana", text: "oi" } as ChatMessage;

describe("a message on the screen", () => {
  let send!: (message: ChatMessage | null) => void;
  let unbind = () => {};
  const open = (settings: Partial<AppSettings>, ingestLive = true) => {
    const config = defaultConfig();
    useStore.setState((s) => ({
      loaded: true,
      highlightedMessage: message,
      snapshot: { ...s.snapshot, state: "live", ingestLive },
      config: { ...config, settings: { ...config.settings, ...settings } },
    }));
    unbind = bindOnScreen((key) => key);
  };
  const switches = () => {
    const { overlayEnabled, overlayOff } = useStore.getState().config!.settings;
    return { overlayEnabled, overlayOff };
  };
  const said = () => useToasts.getState().toasts.map(({ message }) => message);
  const inObs = (...surfaces: string[]) =>
    api.overlayStatus.mockResolvedValue({ inObs: surfaces, asleep: [] });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    useStore.setState(useStore.getInitialState(), true);
    useToasts.setState({ toasts: [] });
    api.subscribeHighlight.mockImplementation((listener) => {
      send = listener;
      return () => {};
    });
    api.overlayClearHighlight.mockResolvedValue(undefined);
    api.overlayStart.mockResolvedValue({});
    api.saveConfig.mockImplementation(async (config: AppConfig) => config);
    inObs("highlight");
  });
  afterEach(() => {
    unbind();
    vi.useRealTimers();
  });

  it("brings the overlay that shows it, and none of the others", async () => {
    open({ overlayEnabled: true, overlayOff: ["highlight", "alerts"] });
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    expect(switches()).toEqual({
      overlayEnabled: true,
      overlayOff: ["alerts"],
    });
    expect(api.overlayStart).not.toHaveBeenCalled();
    expect(said()).toEqual([]);
  });

  it("opens the pages first when no overlay is on", async () => {
    open({ overlayEnabled: false });
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    expect(api.overlayStart).toHaveBeenCalledOnce();
    expect(switches()).toEqual({
      overlayEnabled: true,
      overlayOff: ["chat", "alerts", "counter"],
    });
    expect(api.overlayStatus).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(4000);
    expect(api.overlayStatus).toHaveBeenCalledOnce();
  });

  it("takes the message away when the pages do not open", async () => {
    api.overlayStart.mockRejectedValue(new Error("port taken"));
    open({ overlayEnabled: false });
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    expect(switches().overlayEnabled).toBe(false);
    expect(useStore.getState().highlightedMessage).toBeNull();
    expect(said()).toEqual(["port taken"]);
  });

  it("offers to put it in OBS when the live goes out without it", async () => {
    inObs("chat");
    open({ overlayEnabled: true, overlayOff: [] });
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    const [{ message: text, action }] = useToasts.getState().toasts;
    expect(text).toBe("overlays.highlight.missing");
    action?.onClick();
    expect(useStore.getState()).toMatchObject({
      overlayFocus: "highlight",
      navRequest: "overlays",
    });
  });

  it("stays quiet while OBS is not sending anything", async () => {
    inObs();
    open({ overlayEnabled: true, overlayOff: [] }, false);
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    expect(said()).toEqual([]);
  });

  it("stays quiet about a program that does not say what it has", async () => {
    inObs();
    open({ overlayEnabled: true, overlayOff: [], encoderApp: "streamlabs" });
    send(message);
    await vi.advanceTimersByTimeAsync(10);
    expect(said()).toEqual([]);
  });

  it("goes away with the overlay", () => {
    open({ overlayEnabled: true, overlayOff: [] });
    useStore.getState().setSettings({ overlayOff: ["chat"] });
    expect(api.overlayClearHighlight).not.toHaveBeenCalled();
    useStore.getState().setSettings({ overlayOff: ["chat", "highlight"] });
    expect(api.overlayClearHighlight).toHaveBeenCalledOnce();
  });
});
