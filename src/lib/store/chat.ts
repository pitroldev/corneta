import { api } from "../api";
import { applyChatBatch, type ChatEvent } from "../chatBatch";
import { ALERT_CAP, type AlertList } from "../alertList";
import type { Alert, ChatMessage } from "../types";
import { create } from "zustand";

import type { ChatSideEvent } from "../types";
import {
  chatSideKey,
  type ChatSide,
  type SliceContext,
  type State,
} from "./types";

export const useChatStore = create<AlertList & { chatMessages: ChatMessage[] }>(
  () => ({ chatMessages: [], alerts: [], alertsReceived: 0 }),
);

function applySide(
  side: Record<string, ChatSide>,
  event: ChatSideEvent,
): Record<string, ChatSide> {
  const key = chatSideKey(event.platform, event.source);
  const current: ChatSide = side[key] ?? {
    platform: event.platform,
    source: event.source,
    modes: {},
    pin: null,
    poll: null,
  };
  const next: ChatSide =
    event.kind === "modes"
      ? { ...current, modes: { ...current.modes, ...event.modes } }
      : event.kind === "pin"
        ? { ...current, pin: event.message }
        : { ...current, poll: event.poll };
  return { ...side, [key]: next };
}
const CHAT_CAP = 400;
/** As many as the notices on screen, each with its own way back. */
const MAX_CLEARED = 3;
let historyPending: ChatEvent[] | null = null;
export function hydratePopout() {
  const pending: ChatEvent[] = [];
  historyPending = pending;
  void api
    .chatHistory()
    .then(([messages, alerts]) => {
      if (historyPending !== pending) return;
      historyPending = null;
      useChatStore.setState((state) => {
        const liveIds = new Set(state.chatMessages.map((m) => m.id));
        const combined = messages
          .filter((m) => !liveIds.has(m.id))
          .concat(state.chatMessages)
          .slice(-CHAT_CAP);
        const byId = new Map(
          [...alerts, ...state.alerts].map((a) => [a.id, a]),
        );
        return {
          chatMessages: applyChatBatch(combined, pending, CHAT_CAP),
          alerts: [...byId.values()].slice(-ALERT_CAP),
          alertsReceived: Math.max(state.alertsReceived, byId.size),
        };
      });
    })
    .catch(() => {
      if (historyPending === pending) historyPending = null;
    });
  return () => {
    if (historyPending === pending) historyPending = null;
  };
}

export function subscribeVisibleChat(listener: () => void) {
  if (typeof document === "undefined") return useChatStore.subscribe(listener);
  const update = () => {
    if (!document.hidden) listener();
  };
  const off = useChatStore.subscribe(update);
  document.addEventListener("visibilitychange", update);
  return () => {
    off();
    document.removeEventListener("visibilitychange", update);
  };
}

/** Two lists as one, in the order everything arrived. */
const together = <Line extends { ts: number }>(
  one: readonly Line[],
  other: readonly Line[],
) => [...one, ...other].sort((a, b) => a.ts - b.ts);

export function createChatSlice({
  set,
  get,
  persist,
  flushSave,
}: SliceContext): Pick<
  State,
  | "chatConnected"
  | "chatStatuses"
  | "chatSide"
  | "highlightedMessage"
  | "highlightMessage"
  | "clearHighlight"
  | "alertStatuses"
  | "chatAuth"
  | "bindChat"
  | "bindChatRunning"
  | "connectChat"
  | "disconnectChat"
  | "reopenForGameChat"
  | "bindAlertStatus"
  | "setAlertToken"
  | "clearAlertToken"
  | "bindChatAuth"
  | "sendChat"
  | "setChatSendToken"
  | "clearChatSendToken"
  | "moderate"
  | "clearChat"
  | "bindAlerts"
  | "clearAlerts"
  | "viewers"
  | "bindViewers"
> {
  let flushAlerts = () => {};
  let discardAlerts = () => {};
  let flushPendingChat = () => {};
  let discardPendingChat = () => {};
  // What someone cleared keeps following moderation, so a removed message never comes back whole.
  let cleared: { messages: ChatMessage[] }[] = [];
  let clearedAlerts: AlertList[] = [];
  return {
    chatConnected: false,
    chatStatuses: {},
    chatSide: {},
    highlightedMessage: null,
    alertStatuses: {},
    chatAuth: {},
    async highlightMessage(message) {
      if (get().highlightedMessage?.id === message.id) {
        await get().clearHighlight();
        return;
      }
      const shown = await api.overlayHighlightMessage(message);
      set({ highlightedMessage: shown });
    },
    async clearHighlight() {
      await api.overlayClearHighlight();
      set({ highlightedMessage: null });
    },
    bindChat() {
      let queue: ChatEvent[] = [];
      let timer: ReturnType<typeof setTimeout> | undefined;
      let frame: number | undefined;
      const discard = () => {
        if (timer) clearTimeout(timer);
        if (frame != null) cancelAnimationFrame(frame);
        frame = undefined;
        timer = undefined;
        queue = [];
      };
      discardPendingChat = discard;
      const flush = () => {
        if (timer) clearTimeout(timer);
        if (frame != null) cancelAnimationFrame(frame);
        frame = undefined;
        timer = undefined;
        const events = queue;
        queue = [];
        const deletions = events.filter(({ kind }) => kind === "delete");
        for (const gone of cleared)
          gone.messages = applyChatBatch(gone.messages, deletions, CHAT_CAP);
        if (events.length)
          useChatStore.setState((state) => {
            const chatMessages = applyChatBatch(
              state.chatMessages,
              events,
              CHAT_CAP,
            );
            return chatMessages === state.chatMessages
              ? state
              : { chatMessages };
          });
      };
      flushPendingChat = flush;
      const enqueue = (event: ChatEvent) => {
        if (event.kind === "delete" && historyPending) {
          if (historyPending.length < CHAT_CAP) historyPending.push(event);
          else historyPending = null;
        }
        queue.push(event);
        if (queue.length >= 128) flush();
        else if (!timer) {
          if (typeof requestAnimationFrame === "function" && !document.hidden)
            frame = requestAnimationFrame(flush);
          // Also covers a window that hides before its next frame.
          timer = setTimeout(flush, typeof document === "undefined" ? 16 : 100);
        }
      };
      const unsubscribe = api.subscribeChat(
        (message) => enqueue({ kind: "message", message }),
        (status) => {
          flush();
          set((state) => {
            // A dropped source no longer shows what it had pinned or running.
            const key = chatSideKey(status.platform, status.source);
            const side =
              status.status === "connected" || !state.chatSide[key]
                ? state.chatSide
                : {
                    ...state.chatSide,
                    [key]: { ...state.chatSide[key], pin: null, poll: null },
                  };
            return {
              chatStatuses: {
                ...state.chatStatuses,
                [key]: {
                  platform: status.platform,
                  source: status.source || status.platform,
                  status: status.status,
                },
              },
              chatSide: side,
            };
          });
        },
        (deletion) => enqueue({ kind: "delete", deletion }),
        () => {
          historyPending = null;
          cleared = [];
          clearedAlerts = [];
          discardPendingChat();
          discardAlerts();
          useChatStore.setState({
            chatMessages: [],
            alerts: [],
            alertsReceived: 0,
          });
          set({ chatSide: {}, highlightedMessage: null });
        },
      );
      const unsubscribeSide = api.subscribeChatSide((event) =>
        set((state) => ({ chatSide: applySide(state.chatSide, event) })),
      );
      let alive = true;
      const unsubscribeHighlight = api.subscribeHighlight((message) => {
        if (alive) set({ highlightedMessage: message });
      });
      void api
        .overlayActiveHighlight()
        .then((message) => {
          if (alive) set({ highlightedMessage: message });
        })
        .catch(() => undefined);
      return () => {
        alive = false;
        unsubscribe();
        unsubscribeSide();
        unsubscribeHighlight();
        flush();
        if (discardPendingChat === discard) discardPendingChat = () => {};
        if (flushPendingChat === flush) flushPendingChat = () => {};
      };
    },
    bindChatRunning() {
      // Connection state is backend-global across webviews; updating it must not clear messages.
      return api.subscribeChatRunning((running) =>
        set({ chatConnected: running }),
      );
    },
    async connectChat(t) {
      // The backend reads the channels from the settings file, so pending edits go first.
      await flushSave();
      // Reconnection preserves history; only explicit clearChat removes it.
      set({ chatStatuses: {}, chatSide: {}, alertStatuses: {}, chatAuth: {} });
      await api.chatStart(t);
      await api.alertsStart();
      set({ chatConnected: true });
    },
    async disconnectChat() {
      await api.chatStop();
      await api.alertsStop();
      set({
        chatConnected: false,
        chatStatuses: {},
        chatSide: {},
        alertStatuses: {},
        chatAuth: {},
      });
    },
    async reopenForGameChat() {
      // The restart would drop an edit that is still on its way to the file.
      await flushSave();
      await api.reopenForGameChat();
    },
    bindAlertStatus() {
      return api.subscribeAlertStatus((st) =>
        set((s) => ({
          alertStatuses: {
            ...s.alertStatuses,
            [st.source]: { status: st.status },
          },
        })),
      );
    },
    async setAlertToken(id, token) {
      await flushSave();
      await api.setKey(`alert_${id}`, token);
      const config = get().config;
      if (!config) return;
      persist({
        ...config,
        settings: {
          ...config.settings,
          alertSources: (config.settings.alertSources ?? []).map((a) =>
            a.id === id ? { ...a, hasToken: true } : a,
          ),
        },
      });
    },
    async clearAlertToken(id) {
      await flushSave();
      await api.clearKey(`alert_${id}`);
      const config = get().config;
      if (!config) return;
      persist({
        ...config,
        settings: {
          ...config.settings,
          alertSources: (config.settings.alertSources ?? []).map((a) =>
            a.id === id ? { ...a, hasToken: false } : a,
          ),
        },
      });
    },
    bindChatAuth() {
      return api.subscribeChatAuth((a) =>
        set((s) => ({
          chatAuth: { ...s.chatAuth, [a.source]: { login: a.login, ok: a.ok } },
        })),
      );
    },
    async sendChat(text, sources, reply) {
      return api.chatSend(text, sources, reply);
    },
    async setChatSendToken(id, token) {
      await flushSave();
      await api.setKey(`chat_send_${id}`, token);
      const config = get().config;
      if (!config) return;
      persist({
        ...config,
        settings: {
          ...config.settings,
          chatSources: (config.settings.chatSources ?? []).map((c) =>
            c.id === id ? { ...c, hasSendToken: true } : c,
          ),
        },
      });
    },
    async clearChatSendToken(id) {
      await flushSave();
      await api.clearKey(`chat_send_${id}`);
      const config = get().config;
      if (!config) return;
      persist({
        ...config,
        settings: {
          ...config.settings,
          chatSources: (config.settings.chatSources ?? []).map((c) =>
            c.id === id ? { ...c, hasSendToken: false } : c,
          ),
        },
      });
    },
    async moderate(sourceId, action, opts) {
      await api.chatModerate(sourceId, action, opts);
    },
    clearChat() {
      historyPending = null;
      flushPendingChat();
      const gone = { messages: useChatStore.getState().chatMessages };
      cleared = [...cleared, gone].slice(-MAX_CLEARED);
      useChatStore.setState({ chatMessages: [] });
      return () => {
        if (!cleared.includes(gone)) return;
        cleared = cleared.filter((one) => one !== gone);
        useChatStore.setState(({ chatMessages }) => ({
          chatMessages: applyChatBatch(
            [],
            together(gone.messages, chatMessages).map((message) => ({
              kind: "message",
              message,
            })),
            CHAT_CAP,
          ),
        }));
      };
    },
    bindAlerts() {
      let queue: Alert[] = [];
      let timer: ReturnType<typeof setTimeout> | undefined;
      const flush = () => {
        timer = undefined;
        if (queue.length)
          useChatStore.setState((s) => {
            const known = new Set(s.alerts.map((a) => a.id));
            const fresh = queue.filter(({ id }) => {
              if (known.has(id)) return false;
              known.add(id);
              return true;
            });
            return {
              alerts: s.alerts.concat(fresh).slice(-ALERT_CAP),
              alertsReceived: s.alertsReceived + fresh.length,
            };
          });
        queue = [];
      };
      flushAlerts = () => {
        clearTimeout(timer);
        flush();
      };
      discardAlerts = () => {
        clearTimeout(timer);
        timer = undefined;
        queue = [];
      };
      const stop = api.subscribeAlerts((alert) => {
        queue.push(alert);
        if (queue.length >= ALERT_CAP) {
          clearTimeout(timer);
          flush();
        } else timer ??= setTimeout(flush, 50);
      });
      return () => {
        stop();
        clearTimeout(timer);
        flush();
      };
    },
    clearAlerts() {
      historyPending = null;
      flushAlerts();
      const { alerts, alertsReceived } = useChatStore.getState();
      const gone = { alerts, alertsReceived };
      clearedAlerts = [...clearedAlerts, gone].slice(-MAX_CLEARED);
      useChatStore.setState({ alerts: [], alertsReceived: 0 });
      return () => {
        if (!clearedAlerts.includes(gone)) return;
        clearedAlerts = clearedAlerts.filter((one) => one !== gone);
        useChatStore.setState((now) => {
          const all = together(gone.alerts, now.alerts);
          // A platform can tell the same alert again after a reconnection.
          const alerts = [...new Map(all.map((one) => [one.id, one])).values()];
          return {
            alerts: alerts.slice(-ALERT_CAP),
            alertsReceived:
              gone.alertsReceived +
              now.alertsReceived -
              (all.length - alerts.length),
          };
        });
      };
    },
    viewers: { total: 0, anyLive: false, items: [] },
    bindViewers() {
      return api.subscribeViewers((v) => set({ viewers: v }));
    },
  };
}
