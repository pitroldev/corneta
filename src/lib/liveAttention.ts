import { create } from "zustand";
import { useStore } from "./store";
import type { EngineSnapshot } from "./types";

export const watchKinds = [
  "signal",
  "failed",
  "silentAudio",
  "blackScreen",
  "frozenScreen",
] as const;
type Kind = (typeof watchKinds)[number];
export type Incident = {
  kind: Kind;
  condition: string;
  since: number;
  source?: string;
  dismissed: boolean;
  key: string;
};
export function collectIssues(
  s: EngineSnapshot,
  previous: Incident[],
  now: number,
): Incident[] {
  const next: Incident[] = [];
  if (s.state !== "live") return next;
  function add(kind: Kind, id = "", source?: string) {
    const condition = [s.operationId ?? s.startedAt, kind, id].join("/");
    next.push(
      previous.find((e) => e.condition === condition) ?? {
        kind,
        condition,
        since: now,
        source,
        key: condition + "/" + now,
        dismissed: false,
      },
    );
  }
  for (const target of Object.values(s.targets)) {
    if (target.state === "signal-lost")
      add("signal", target.targetId, target.name);
    else if (target.state === "error")
      add("failed", target.targetId, target.name);
  }
  if (!next.some((i) => i.kind === "signal")) {
    for (const k of ["silentAudio", "blackScreen", "frozenScreen"] as const)
      if (s[k]) add(k);
  }
  return next;
}
type Session = {
  issues: Incident[];
  live: boolean;
  thanked: Set<string>;
  seen: Set<string>;
};
export const useAttention = create<Session>(() => ({
  issues: [],
  live: false,
  seen: new Set(),
  thanked: new Set(),
}));
type Action =
  | { type: "sync" | "panel" }
  | { type: "dismiss"; key: string }
  | { type: "seen"; ids: string[] }
  | { type: "thanks"; id: string; value: boolean };
let remote: BroadcastChannel | undefined;
export function attention(action: Action) {
  if (remote) {
    remote.postMessage(action);
    return;
  }
  if (action.type === "panel") {
    useStore.getState().requestNavigate("golive");
    return;
  }
  const state = useAttention.getState();
  if (action.type === "dismiss")
    useAttention.setState({
      issues: state.issues.map((i) =>
        i.key === action.key ? { ...i, dismissed: true } : i,
      ),
    });
  if (action.type === "seen")
    useAttention.setState({
      seen: new Set([...state.seen, ...action.ids].slice(-500)),
    });
  if (action.type === "thanks") {
    const next = new Set(state.thanked);
    if (action.value) next.add(action.id);
    else next.delete(action.id);
    useAttention.setState({
      thanked: new Set([...next].slice(-500)),
      seen: new Set([...state.seen, action.id].slice(-500)),
    });
  }
}
export function bindAttention(popout: boolean) {
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("corneta:attention:v1")
      : undefined;
  if (popout && channel) {
    remote = channel;
    channel.onmessage = ({ data }: MessageEvent<Session>) =>
      useAttention.setState(data);
    attention({ type: "sync" });
    return () => {
      channel.close();
      remote = undefined;
    };
  }
  const publish = () => channel?.postMessage(useAttention.getState());
  if (channel)
    channel.onmessage = ({ data }: MessageEvent<Action>) => {
      if (data.type === "sync") publish();
      else attention(data);
    };
  const sync = (s: EngineSnapshot) => {
    const prev = useAttention.getState();
    const issues = collectIssues(s, prev.issues, Date.now());
    const live = s.state === "live";
    if (
      prev.live !== live ||
      issues.length !== prev.issues.length ||
      issues.some((i, n) => i !== prev.issues[n])
    )
      useAttention.setState({ issues, live });
  };
  sync(useStore.getState().snapshot);
  const off = useStore.subscribe((s, prev) => {
    if (s.snapshot !== prev.snapshot) sync(s.snapshot);
    if (s.chatConnected && !prev.chatConnected)
      useAttention.setState({ seen: new Set(), thanked: new Set() });
  });
  const sub = useAttention.subscribe(publish);
  publish();
  return () => {
    sub();
    off();
    channel?.close();
  };
}
