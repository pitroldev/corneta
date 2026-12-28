import { create } from "zustand";
import { api } from "../../lib/api";
import { useStore } from "../../lib/store";
import { useChatStore } from "../../lib/store/chat";
import {
  QuestionPlayer,
  initialListening,
  type ListeningState,
} from "../../lib/questionPlayer";
import { questionOf, type PlatformFilter } from "../../lib/chatQuestions";

interface Session {
  highlightFailed: boolean;
  removed: Set<string>;
  separated: Set<string>;
  undo: string[];
  listening: ListeningState;
}

export const useQuestions = create<Session>(() => ({
  highlightFailed: false,
  removed: new Set(),
  separated: new Set(),
  undo: [],
  listening: initialListening,
}));
let language = "pt-BR";
let unsubscribe: (() => void) | undefined;
let owned: string | undefined;
const announce = (on: boolean) =>
  void api.setQuestionListening(on).catch(() => {});
const player = new QuestionPlayer({
  read: (text) => api.readQuestion(text, language),
  create: () => new Audio(),
  changed: (listening) => {
    if (listening.enabled !== useQuestions.getState().listening.enabled)
      announce(listening.enabled);
    useQuestions.setState({ listening });
    maintenance();
  },
});

export const messages = () => useChatStore.getState().chatMessages;
function scope(filter: PlatformFilter | undefined, members: boolean) {
  player.setScope(
    filter,
    members,
    messages().filter((m) => !useQuestions.getState().removed.has(m.id)),
  );
}
function releaseHighlight() {
  const id = owned;
  owned = undefined;
  const store = useStore.getState();
  if (id && store.highlightedMessage?.id === id)
    void store.clearHighlight().catch(() => {});
}
function synchronize() {
  const state = useQuestions.getState();
  const latest = messages();
  if (
    owned &&
    !latest.some(
      (m) => m.id === owned && !m.deleted && !state.removed.has(m.id),
    )
  )
    releaseHighlight();
  player.sync(latest, state.removed);
  if (state.removed.size || state.separated.size) {
    const ids = new Set(latest.map((m) => m.id));
    const removed = new Set([...state.removed].filter((id) => ids.has(id)));
    const separated = new Set([...state.separated].filter((id) => ids.has(id)));
    if (
      removed.size !== state.removed.size ||
      separated.size !== state.separated.size
    )
      useQuestions.setState({
        removed,
        separated,
        undo: state.undo.filter((id) => ids.has(id)),
      });
  }
  maintenance();
}
function maintenance() {
  const state = useQuestions.getState();
  if (
    !state.listening.enabled &&
    !state.removed.size &&
    !state.separated.size &&
    !owned
  ) {
    unsubscribe?.();
    unsubscribe = undefined;
  } else if (!unsubscribe) {
    const offChat = useChatStore.subscribe((s, prev) => {
      if (s.chatMessages !== prev.chatMessages) synchronize();
    });
    const offStore = useStore.subscribe((s, prev) => {
      if (!s.chatConnected && prev.chatConnected) player.stop();
      if (
        owned &&
        prev.highlightedMessage?.id === owned &&
        s.highlightedMessage?.id !== owned
      ) {
        owned = undefined;
        maintenance();
      }
    });
    const stop = () => {
      if (player.state.enabled) player.stop("device");
    };
    navigator.mediaDevices?.addEventListener?.("devicechange", stop);
    window.addEventListener("pagehide", stop);
    unsubscribe = () => {
      offChat();
      offStore();
      navigator.mediaDevices?.removeEventListener?.("devicechange", stop);
      window.removeEventListener("pagehide", stop);
    };
  }
}
function dismiss(ids: string[]) {
  useQuestions.setState((state) => ({
    removed: new Set([...state.removed, ...ids]),
    undo: ids,
  }));
  synchronize();
}
function restore() {
  const { removed, undo } = useQuestions.getState();
  useQuestions.setState({
    removed: new Set([...removed].filter((k) => !undo.includes(k))),
    undo: [],
  });
  maintenance();
}
function separate(id: string) {
  const next = new Set(useQuestions.getState().separated);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  useQuestions.setState({ separated: next });
  maintenance();
}
async function toggleHighlight(id: string) {
  const message = messages().find((m) => m.id === id);
  if (!message || message.deleted || useQuestions.getState().removed.has(id))
    return;
  await useStore.getState().highlightMessage(message);
  owned = useStore.getState().highlightedMessage?.id === id ? id : undefined;
  synchronize();
}

// WebKit accepts an output only from a page that was given the microphone and has listed the outputs,
// so a list opened in the floating chat is not enough for the page that plays the questions.
async function refreshOutputs() {
  const media = navigator.mediaDevices;
  const listed = (await media.enumerateDevices()).some(
    (device) => device.kind === "audiooutput",
  );
  // Opening the input counts as a device change, which would turn the reader off.
  if (listed || player.state.enabled) return;
  const input = await media.getUserMedia({ audio: true });
  input.getTracks().forEach((track) => track.stop());
  await media.enumerateDevices();
}

type Surface = "main" | "chat";
/** Panels without a filter of their own send none, and what the headphones play stays as chosen elsewhere. */
type Action =
  | { type: "dismiss"; ids: string[] }
  | { type: "separate" | "hear" | "highlight"; id: string }
  | {
      type: "enable";
      sink: string;
      locale: string;
      filter?: PlatformFilter;
      auto: boolean;
    }
  | { type: "members" | "auto"; value: boolean; filter?: PlatformFilter }
  | { type: "filter"; filter: PlatformFilter }
  | { type: "volume"; value: number }
  | {
      type:
        | "restore"
        | "stop"
        | "toggle"
        | "skip"
        | "clear"
        | "acknowledge"
        | "outputs";
    };

let remote: BroadcastChannel | undefined;
let filterOwner: Surface = "main";

function apply(action: Action, from: Surface) {
  const { type } = action;
  switch (type) {
    case "dismiss":
      return dismiss(action.ids);
    case "restore":
      return restore();
    case "separate":
      return separate(action.id);
    case "highlight":
      useQuestions.setState({ highlightFailed: false });
      void toggleHighlight(action.id).catch(() =>
        useQuestions.setState({ highlightFailed: true }),
      );
      return;
    case "acknowledge":
      return useQuestions.setState({ highlightFailed: false });
    case "outputs":
      return void refreshOutputs().catch(() => {});
    case "enable":
      if (player.state.enabled || !action.sink) return;
      language = action.locale;
      filterOwner = from;
      scope(action.filter ?? null, player.state.members);
      player.enable(action.sink);
      if (action.auto) player.automatic(true, messages());
      return;
    case "filter":
      if (player.state.enabled && from === filterOwner)
        scope(action.filter, player.state.members);
      return;
    case "members":
      if (action.filter !== undefined) filterOwner = from;
      return scope(action.filter, action.value);
    case "auto":
      if (action.filter !== undefined) filterOwner = from;
      if (action.value) scope(action.filter, player.state.members);
      return player.automatic(action.value, messages());
    case "volume":
      return player.volume(action.value);
    case "toggle":
      return player.toggle();
    case "stop":
      return player.stop();
    case "skip":
      return player.next();
    case "clear":
      return player.clear();
    case "hear": {
      const message = messages().find((m) => m.id === action.id);
      if (!message || useQuestions.getState().removed.has(message.id)) return;
      const question = questionOf(message);
      if (question) player.enqueue(question);
    }
  }
}

export function act(action: Action) {
  if (remote) remote.postMessage(action);
  else apply(action, "main");
}

// Only the main webview owns synthesis and playback, even when its chat screen is unmounted.
export function bindQuestionSession(surface: Surface) {
  const channel = new BroadcastChannel("corneta:questions:v1");
  if (surface === "chat") {
    remote = channel;
    channel.onmessage = ({ data }: MessageEvent<Session>) =>
      useQuestions.setState(data);
    channel.postMessage({ type: "sync" });
    return () => {
      remote = undefined;
      channel.close();
    };
  }
  const publish = () => channel.postMessage(useQuestions.getState());
  const off = useQuestions.subscribe(publish);
  channel.onmessage = ({ data }: MessageEvent<Action | { type: "sync" }>) => {
    if (data.type === "sync") publish();
    else if (data.type === "enable")
      void api.asClick(() => apply(data, "chat"));
    else apply(data, "chat");
  };
  publish();
  // A reloaded page starts with the reader off, whatever the previous one had asked for.
  announce(player.state.enabled);
  return () => {
    off();
    channel.close();
  };
}
