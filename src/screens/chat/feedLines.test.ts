import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALERT_CAP } from "../../lib/alertList";
import { defaultConfig } from "../../lib/factory";
import { useStore } from "../../lib/store";
import { useChatStore } from "../../lib/store/chat";
import { useToasts } from "../../lib/toast";
import type { Alert, ChatDelete, ChatMessage } from "../../lib/types";
import { clearAlerts, clearChat, mixedLines } from "./feedLines";

const api = vi.hoisted(() => ({
  subscribeChat: vi.fn(),
  subscribeChatSide: vi.fn(),
  subscribeHighlight: vi.fn(),
  subscribeAlerts: vi.fn(),
  overlayActiveHighlight: vi.fn(),
}));
vi.mock("../../lib/api", () => ({
  api,
  IS_TAURI: true,
  START_CANCELLED: "cancelled",
}));
vi.mock("../../lib/telemetry", () => ({ addStep: vi.fn(), capture: vi.fn() }));

const message = (n: number): ChatMessage => ({
  id: `line${n}`,
  ts: n,
  platform: "twitch",
  source: "channel",
  nativeId: `native${n}`,
  author: "viewer",
  text: `text ${n}`,
  fragments: [],
  badges: [],
});
const alert = (n: number): Alert => ({
  id: `${n}`,
  platform: "twitch",
  source: "channel",
  kind: "follow",
  user: "viewer",
  ts: n,
});
const same = (key: string) => key;

describe("the way back from clearing the chat", () => {
  let receive: (message: ChatMessage) => void;
  let moderate: (deletion: ChatDelete) => void;
  let reset: () => void;
  let receiveAlert: (alert: Alert) => void;
  let stop: () => void;
  const settle = () => vi.advanceTimersByTimeAsync(200);
  const undo = (from = -1) =>
    useToasts.getState().toasts.slice(from)[0]!.action!.onClick();
  const chat = () => useChatStore.getState().chatMessages;
  const lines = () => mixedLines().map(({ id }) => id);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    api.overlayActiveHighlight.mockResolvedValue(null);
    for (const one of [
      api.subscribeChat,
      api.subscribeChatSide,
      api.subscribeHighlight,
      api.subscribeAlerts,
    ])
      one.mockReturnValue(() => {});
    useToasts.setState({ toasts: [] });
    useStore.setState({ loaded: true, config: defaultConfig() });
    useChatStore.setState(useChatStore.getInitialState(), true);
    const offChat = useStore.getState().bindChat();
    const offAlerts = useStore.getState().bindAlerts();
    [receive, , moderate, reset] = api.subscribeChat.mock.calls[0];
    [receiveAlert] = api.subscribeAlerts.mock.calls[0];
    stop = () => {
      offChat();
      offAlerts();
    };
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it("brings every line back in order, with what arrived since", async () => {
    receive(message(1));
    receiveAlert(alert(2));
    await settle();
    // Still on its way to the screen when the chat is cleared.
    receive(message(3));
    clearChat(same);
    expect(chat()).toEqual([]);
    expect(lines()).toEqual([]);
    receive(message(4));
    await settle();
    expect(lines()).toEqual(["line4"]);
    undo();
    expect(lines()).toEqual(["line1", "alert:2", "line3", "line4"]);
  });

  it("does not bring back whole what moderation removed meanwhile", async () => {
    receive(message(1));
    receive(message(2));
    await settle();
    clearChat(same);
    moderate({
      platform: "twitch",
      source: "channel",
      scope: "message",
      nativeId: "native1",
    });
    await settle();
    undo();
    expect(chat().map(({ id, deleted }) => [id, !!deleted])).toEqual([
      ["line1", true],
      ["line2", false],
    ]);
  });

  it("keeps the newest lines when a busy chat filled up again", async () => {
    for (let n = 0; n < 400; n++) receive(message(n));
    await settle();
    clearChat(same);
    for (let n = 400; n < 700; n++) receive(message(n));
    await settle();
    undo();
    expect(chat()).toHaveLength(400);
    expect(chat()[0].id).toBe("line300");
    expect(chat()[399].id).toBe("line699");
  });

  it("brings back what each of two clears took, and each only once", async () => {
    receive(message(1));
    await settle();
    clearChat(same);
    receive(message(2));
    await settle();
    clearChat(same);
    undo(-2);
    expect(lines()).toEqual(["line1"]);
    undo(-2);
    expect(lines()).toEqual(["line1"]);
    undo();
    expect(chat()).toHaveLength(2);
  });

  it("brings everything back in order, whichever clear is undone first", async () => {
    for (const n of [1, 2]) {
      receive(message(2 * n));
      receiveAlert(alert(2 * n + 1));
      await settle();
      clearChat(same);
    }
    receive(message(6));
    await settle();
    undo(-2);
    undo();
    expect(lines()).toEqual(["line2", "alert:3", "line4", "alert:5", "line6"]);
  });

  it("keeps the newest lines when two clears of a busy chat are undone", async () => {
    for (let from = 0; from < 600; from += 200) {
      if (from > 0) clearChat(same);
      for (let n = from; n < from + 200; n++) receive(message(n));
      await settle();
    }
    undo(-2);
    undo();
    expect(chat()).toHaveLength(400);
    expect(chat()[0].id).toBe("line200");
    expect(chat()[399].id).toBe("line599");
  });

  it("does not repeat an alert that arrived again after the clear", async () => {
    receiveAlert(alert(1));
    await settle();
    clearAlerts(same);
    receiveAlert(alert(1));
    receiveAlert(alert(2));
    await settle();
    undo();
    expect(lines()).toEqual(["alert:1", "alert:2"]);
    expect(useChatStore.getState().alertsReceived).toBe(2);
  });

  it("has nothing to bring back once the chat itself was erased", async () => {
    receive(message(1));
    receiveAlert(alert(1));
    await settle();
    clearChat(same);
    clearAlerts(same);
    reset();
    undo(-2);
    undo();
    expect(lines()).toEqual([]);
  });

  it("brings alerts back within their limit", async () => {
    for (let n = 0; n < ALERT_CAP; n++) receiveAlert(alert(n));
    await settle();
    clearAlerts(same);
    expect(useChatStore.getState()).toMatchObject({
      alerts: [],
      alertsReceived: 0,
    });
    receiveAlert(alert(ALERT_CAP));
    await settle();
    undo();
    const { alerts, alertsReceived } = useChatStore.getState();
    expect(alerts).toHaveLength(ALERT_CAP);
    expect(alerts[ALERT_CAP - 1].id).toBe(`${ALERT_CAP}`);
    expect(alertsReceived).toBe(ALERT_CAP + 1);
  });
});
