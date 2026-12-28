import type { LanguageSetting } from "../lib/i18n/locale";
import { DESTINATIONS } from "../platforms/destinations";
import type {
  CounterState,
  DeckCombo,
  DeckComboStep,
  PlatformPreset,
} from "../lib/types";

export type EngineState = "stopped" | "starting" | "live" | "error";

export interface DeckTarget {
  id: string;
  platform: string;
  name: string;
  /** Engine target state: live, connecting, reconnecting, paused, signal-lost, brb, error, off… */
  state: string;
  bitrateKbps: number;
  fps: number;
  dropped: number;
}

export interface DeckMark {
  /** Milliseconds since the live started. */
  at: number;
  label: string;
}

export interface DeckState {
  lang: LanguageSetting;
  pc: string;
  /** The PC clock when the state was built. */
  now: number;
  device?: { id: string; name: string };
  live: {
    /** The one on its way, on the air or, when nothing runs, the last one. */
    id?: string | null;
    state: EngineState;
    startedAt: number | null;
    forcedBrb: boolean;
    brbArmed: boolean;
    blackScreen: boolean;
    frozenScreen: boolean;
    silentAudio: boolean;
    signalLost: boolean;
    ingestLive: boolean;
    message?: string | null;
  };
  targets: DeckTarget[];
  viewers: {
    total: number | null;
    items: { platform: string; viewers: number }[];
  };
  machine: { cpu?: number | null; gpu?: number | null };
  obs: {
    connected: boolean;
    scenes: string[];
    scene: string | null;
    mic: { name: string; muted: boolean } | null;
  };
  ready: { platforms: number; total: number };
  protections: {
    brb: boolean;
    autoBitrate: boolean;
    loudness: boolean;
    blackScreen: boolean;
    frozenScreen: boolean;
    silentAudio: boolean;
  };
  title: string;
  layout: string[];
  combos: DeckCombo[];
  counters: CounterState[];
  chatPlatforms: string[];
  /** The streamer's chat names, lowercase, for spotting @mentions. */
  handles: string[];
  /** Message currently displayed on the OBS highlight overlay, if any. */
  highlight?: {
    id: string;
    author: string;
    platform: string;
    text: string;
  } | null;
  session: {
    startedAt: number | null;
    endedAt: number | null;
    marks: DeckMark[];
    peak: number;
  };
}

export interface DeckChat {
  id: string;
  platform: string;
  source: string;
  author: string;
  authorId?: string | null;
  nativeId?: string | null;
  color?: string | null;
  text: string;
  ts: number;
  highlight?: string | null;
  system?: boolean;
}

/** Names a live the way the PC does, without `randomUUID`, which a page over HTTP does not have. */
export function newLiveId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

/** The live this phone asked for, while the PC has neither answered nor told its end. */
export const stillAsked = (
  asked: string | null,
  { id, state }: Pick<DeckState["live"], "id" | "state">,
): string | null =>
  id === asked && (state === "stopped" || state === "error") ? null : asked;

/** What an order to end is about: the live on screen, or the one the PC has not told about yet. */
export const liveToEnd = (
  { id, state }: Pick<DeckState["live"], "id" | "state">,
  asked: string | null,
): string | null =>
  (state === "starting" || state === "live" ? id : asked) ?? null;

/** Where a start is, from the button of the phone to the first picture on the air. */
export type EntryStep =
  | "waiting"
  /** The picture is taking longer than it should. */
  | "late"
  | "picture";

export function entryStep(
  live: Pick<DeckState["live"], "state" | "ingestLive">,
  /** This phone asked for it, and the PC has not answered yet. */
  asking: boolean,
  late: boolean,
): EntryStep | null {
  if (live.state === "starting")
    return live.ingestLive ? "picture" : late ? "late" : "waiting";
  return asking ? "waiting" : null;
}

export interface DeckAlert {
  kind: string;
  platform: string;
  user: string;
  amount?: number | null;
  currency?: string | null;
  tier?: string | null;
}

/** Engine events the PC announces by code; the phone words them in its own language. */
export type DeckNotice = "ingestRestarted";

export type ServerMessage =
  | { type: "pong" }
  | ({ type: "state" } & DeckState)
  | { type: "pair-hello"; pub: string }
  | { type: "hello-ack"; pub: string }
  | { type: "pairing"; code: string; pc: string }
  | { type: "paired"; v?: number; device: string; key: string; name: string }
  | {
      type:
        | "refused"
        | "pair-invalid"
        | "pair-expired"
        | "revoked"
        | "unknown-device"
        | "re-pair-required";
    }
  | { type: "pair-full"; message: string }
  | { type: "chat"; message: DeckChat }
  | { type: "chat-history"; messages: DeckChat[] }
  | { type: "chat-batch"; messages: DeckChat[] }
  | { type: "chat-delete"; event: Record<string, unknown> }
  | { type: "alert"; alert: DeckAlert }
  | { type: "notice"; notice: DeckNotice }
  | {
      type: "result";
      id: string;
      ok: boolean;
      data?: unknown;
      message?: string;
    };

export const DEFAULT_LAYOUT = [
  "mark",
  "brb",
  "mic",
  "scene",
  "title",
  "say",
  "stop",
] as const;
export const MAX_KEYS = 10;
export const MAX_COMBOS = 8;
export const MAX_COMBO_STEPS = 8;
const BASE_ACTIONS = new Set([
  "mark",
  "brb",
  "mic",
  "scene",
  "title",
  "say",
  "stop",
  "break",
  "bye",
]);

export function preset(platform: string): PlatformPreset | undefined {
  return DESTINATIONS.find((d) => d.id === platform);
}

/** Platforms in the stream, in catalog order, without repeats. */
export function livePlatforms(state: DeckState): string[] {
  const seen = new Set(state.targets.map((t) => t.platform));
  return DESTINATIONS.map((d) => d.id).filter((id) => seen.has(id));
}

export function comboId(id: string): string | null {
  return id.startsWith("combo:") ? id.slice(6) : null;
}

export function findCombo(id: string, state: DeckState): DeckCombo | undefined {
  const wanted = comboId(id);
  return wanted === null
    ? undefined
    : state.combos.find((c) => c.id === wanted);
}

export function counterId(id: string): string | null {
  return id.startsWith("counter:") ? id.slice(8) : null;
}

export function findCounter(
  id: string,
  state: DeckState,
): CounterState | undefined {
  const wanted = counterId(id);
  return wanted === null
    ? undefined
    : state.counters.find((c) => c.id === wanted);
}

export function isAction(id: string, state: DeckState): boolean {
  if (BASE_ACTIONS.has(id)) return true;
  if (comboId(id) !== null) return findCombo(id, state) !== undefined;
  if (counterId(id) !== null) return findCounter(id, state) !== undefined;
  const platform = id.startsWith("pause:") ? id.slice(6) : null;
  return platform !== null && livePlatforms(state).includes(platform);
}

/** The built-in keys, with the counters viewers see within easy reach. */
export function builtInLayout(state: DeckState): string[] {
  const counters = state.counters
    .filter((c) => c.shown)
    .slice(0, MAX_KEYS - DEFAULT_LAYOUT.length)
    .map((c) => `counter:${c.id}`);
  const after = DEFAULT_LAYOUT.indexOf("mic") + 1;
  return [
    ...DEFAULT_LAYOUT.slice(0, after),
    ...counters,
    ...DEFAULT_LAYOUT.slice(after),
  ];
}

/** The saved layout, or the built-in one; buttons for platforms no longer in the stream drop out. */
export function effectiveLayout(state: DeckState): string[] {
  const source = state.layout.length ? state.layout : builtInLayout(state);
  return source.filter((id) => isAction(id, state)).slice(0, MAX_KEYS);
}

export type CatalogGroup = "live" | "obs" | "chat" | "counters" | "combos";

export function catalog(
  state: DeckState,
): { group: CatalogGroup; id: string }[] {
  return [
    { group: "live" as const, id: "mark" },
    { group: "live" as const, id: "brb" },
    { group: "live" as const, id: "stop" },
    { group: "live" as const, id: "title" },
    ...livePlatforms(state).map((p) => ({
      group: "live" as const,
      id: `pause:${p}`,
    })),
    { group: "obs" as const, id: "mic" },
    { group: "obs" as const, id: "scene" },
    { group: "chat" as const, id: "say" },
    ...state.counters.map((c) => ({
      group: "counters" as const,
      id: `counter:${c.id}`,
    })),
    { group: "combos" as const, id: "break" },
    { group: "combos" as const, id: "bye" },
    ...state.combos.map((c) => ({
      group: "combos" as const,
      id: `combo:${c.id}`,
    })),
  ];
}

/** A number this phone already shows while the PC has not said it back. */
export interface CountEcho {
  value: number;
  /** Taps the PC has not answered yet. */
  waiting: number;
}

export type CountEvent =
  | { kind: "tap"; delta: 1 | -1; from: number }
  /** `value` is null when the PC refused the tap. */
  | { kind: "answer"; value: number | null }
  /** The PC sent a different number in its state. */
  | { kind: "state" };

/**
 * Shows each tap at once. The PC answers a tap before its next state carries the number, so the
 * answer stays on screen until then and the number never steps back.
 */
export function countEcho(
  echo: CountEcho | null,
  event: CountEvent,
): CountEcho | null {
  switch (event.kind) {
    case "tap":
      return {
        value: Math.max(0, (echo?.value ?? event.from) + event.delta),
        waiting: (echo?.waiting ?? 0) + 1,
      };
    case "answer":
      if (!echo || event.value === null) return null;
      return echo.waiting > 1
        ? { ...echo, waiting: echo.waiting - 1 }
        : { value: event.value, waiting: 0 };
    case "state":
      return echo?.waiting ? echo : null;
  }
}

export function swap<T>(list: readonly T[], a: number, b: number): T[] {
  const next = [...list];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function hms(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** Same rule as the overlay and the desktop chat. */
export function matchesDelete(
  message: DeckChat,
  event: Record<string, unknown>,
): boolean {
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  if (message.platform !== str(event.platform)) return false;
  switch (event.scope) {
    case "message":
      return (
        (event.source == null || message.source === str(event.source)) &&
        !!message.nativeId &&
        message.nativeId === str(event.nativeId)
      );
    case "user":
      if (message.source !== str(event.source)) return false;
      return str(event.authorId) !== undefined
        ? message.authorId === str(event.authorId)
        : message.author === str(event.author);
    case "all":
      return message.source === str(event.source);
    default:
      return false;
  }
}

export function novelChat(list: DeckChat[], batch: DeckChat[]) {
  const known = new Set(list.map((m) => m.id));
  return batch.filter((m) => {
    if (known.has(m.id)) return false;
    known.add(m.id);
    return true;
  });
}

export function appendChat(
  list: DeckChat[],
  message: DeckChat,
  limit = 80,
): DeckChat[] {
  const next = list.some((m) => m.id === message.id)
    ? list
    : [...list, message];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export type AlertGroup = "raids" | "subs" | "money";

/** Follows, streaks and rewards arrive too often to banner, so they have no group. */
const ALERT_GROUPS: Record<string, AlertGroup> = {
  raid: "raids",
  sub: "subs",
  resub: "subs",
  subgift: "subs",
  member: "subs",
  upgrade: "subs",
  payforward: "subs",
  milestone: "subs",
  tip: "money",
  bits: "money",
  superchat: "money",
  charity: "money",
  kicks: "money",
  gift: "money",
};

export function alertGroup(kind: string): AlertGroup | null {
  return ALERT_GROUPS[kind] ?? null;
}

/** Alerts worth interrupting the deck for, as this phone asked. */
export function alertWanted(
  alert: DeckAlert,
  notify: DeckPrefs["notify"],
): boolean {
  const group = alertGroup(alert.kind);
  return group !== null && notify[group];
}

export type Size = "s" | "m" | "l" | "xl";
export type Density = "compact" | "normal" | "large";
export type Theme = "dark" | "light" | "contrast";
export type Hand = "right" | "left";
/** How long community alerts and mentions stay up; problems stay while they last. */
export type AlertTime = "short" | "normal" | "sticky";

export const ALERT_TIME_MS: Record<AlertTime, number | null> = {
  short: 5_000,
  normal: 12_000,
  sticky: null,
};

/** How this phone shows the deck. Kept on the phone: a tablet and a phone can differ. */
export interface DeckPrefs {
  notify: {
    /** "Marked the moment" confirmations. */
    marks: boolean;
    /** Confirmations of the other actions: BE RIGHT BACK, mic, scene, chat. */
    actions: boolean;
    mentions: boolean;
    raids: boolean;
    subs: boolean;
    money: boolean;
    micMuted: boolean;
  };
  vibrate: boolean;
  guardKeys: boolean;
  twoTaps: boolean;
  keepAwake: boolean;
  allowVideo: boolean;
  alarm: boolean;
  alertTime: AlertTime;
  theme: Theme;
  hand: Hand;
  ui: Size;
  chat: Size;
  keys: Density;
  /** Keys per row on an upright phone. */
  columns: 2 | 3;
  alerts: Density;
}

export const DEFAULT_PREFS: DeckPrefs = {
  notify: {
    marks: true,
    actions: true,
    mentions: true,
    raids: true,
    subs: true,
    money: true,
    micMuted: true,
  },
  vibrate: true,
  guardKeys: true,
  twoTaps: false,
  keepAwake: true,
  allowVideo: false,
  alarm: false,
  alertTime: "normal",
  theme: "dark",
  hand: "right",
  ui: "m",
  chat: "m",
  keys: "normal",
  columns: 2,
  alerts: "normal",
};

/** Viewport scale for each interface size; the browser scales every layer the same way. */
export const UI_SCALE: Record<Size, number> = {
  s: 0.9,
  m: 1,
  l: 1.12,
  xl: 1.25,
};

const PREFS_KEY = "corneta.deck.prefs";
const SIZES: readonly Size[] = ["s", "m", "l", "xl"];
const DENSITIES: readonly Density[] = ["compact", "normal", "large"];

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Saved preferences, with anything unknown or broken falling back to the default. */
export function sanitizePrefs(raw: unknown): DeckPrefs {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const notify = (
    value.notify && typeof value.notify === "object" ? value.notify : {}
  ) as Record<string, unknown>;
  const flag = (v: unknown, fallback: boolean) =>
    typeof v === "boolean" ? v : fallback;
  const d = DEFAULT_PREFS;
  return {
    notify: {
      marks: flag(notify.marks, d.notify.marks),
      actions: flag(notify.actions, d.notify.actions),
      mentions: flag(notify.mentions, d.notify.mentions),
      raids: flag(notify.raids, d.notify.raids),
      subs: flag(notify.subs, d.notify.subs),
      money: flag(notify.money, d.notify.money),
      micMuted: flag(notify.micMuted, d.notify.micMuted),
    },
    vibrate: flag(value.vibrate, d.vibrate),
    guardKeys: flag(value.guardKeys, d.guardKeys),
    twoTaps: flag(value.twoTaps, d.twoTaps),
    keepAwake: flag(value.keepAwake, d.keepAwake),
    allowVideo: flag(value.allowVideo, d.allowVideo),
    alarm: flag(value.alarm, d.alarm),
    alertTime: pick(
      value.alertTime,
      ["short", "normal", "sticky"] as const,
      d.alertTime,
    ),
    theme: pick(value.theme, ["dark", "light", "contrast"] as const, d.theme),
    hand: pick(value.hand, ["right", "left"] as const, d.hand),
    ui: pick(value.ui, SIZES, d.ui),
    chat: pick(value.chat, SIZES, d.chat),
    keys: pick(value.keys, DENSITIES, d.keys),
    columns: pick(value.columns, [2, 3] as const, d.columns),
    alerts: pick(value.alerts, DENSITIES, d.alerts),
  };
}

export function loadPrefs(storage: Pick<Storage, "getItem">): DeckPrefs {
  try {
    return sanitizePrefs(JSON.parse(storage.getItem(PREFS_KEY) ?? "null"));
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(storage: Pick<Storage, "setItem">, prefs: DeckPrefs) {
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Without storage the choices last until the page reloads.
  }
}

export function guessDeviceName(userAgent: string): string {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  const model = /Android [\d.]+; ([^;)]+?)(?: Build|\))/i
    .exec(userAgent)?.[1]
    ?.trim();
  if (model && model.length <= 24 && !/^K$/i.test(model)) return model;
  return /Android/i.test(userAgent) ? "Android" : "";
}

export interface Credentials {
  v: 2;
  device: string;
  key: string;
}

export type StoredCredentials =
  | { status: "v2"; credentials: Credentials }
  | { status: "legacy" }
  | { status: "none" };

const CREDENTIALS_KEY = "corneta.deck.device";

export function loadStoredCredentials(
  storage: Pick<Storage, "getItem">,
): StoredCredentials {
  try {
    const raw = storage.getItem(CREDENTIALS_KEY);
    if (!raw) return { status: "none" };
    const value = JSON.parse(raw) as Partial<
      Credentials & { secret?: unknown }
    >;
    if (
      value.v === 2 &&
      typeof value.device === "string" &&
      typeof value.key === "string" &&
      value.device.length > 0 &&
      value.key.length > 0
    ) {
      return {
        status: "v2",
        credentials: { v: 2, device: value.device, key: value.key },
      };
    }
    if (typeof value.device === "string" && typeof value.secret === "string") {
      return { status: "legacy" };
    }
    return { status: "none" };
  } catch {
    return { status: "none" };
  }
}

export function loadCredentials(
  storage: Pick<Storage, "getItem">,
): Credentials | null {
  const stored = loadStoredCredentials(storage);
  return stored.status === "v2" ? stored.credentials : null;
}

export function saveCredentials(
  storage: Pick<Storage, "setItem">,
  credentials: Credentials,
) {
  try {
    storage.setItem(CREDENTIALS_KEY, JSON.stringify(credentials));
  } catch {
    // Without storage the phone pairs again next time.
  }
}

export function clearCredentials(storage: Pick<Storage, "removeItem">) {
  try {
    storage.removeItem(CREDENTIALS_KEY);
  } catch {
    // Nothing to forget.
  }
}

const PENDING_TOKEN = "corneta.deck.pairToken";

/** Keeps a scanned token for this tab until it is used, so a reload on the name step still pairs. */
export function rememberToken(
  storage: Pick<Storage, "setItem">,
  token: string,
) {
  try {
    storage.setItem(PENDING_TOKEN, token);
  } catch {
    // The token stays in memory for this page only.
  }
}

export function pendingToken(storage: Pick<Storage, "getItem">): string | null {
  try {
    return tokenFromHash(`#t=${storage.getItem(PENDING_TOKEN) ?? ""}`);
  } catch {
    return null;
  }
}

export function forgetToken(storage: Pick<Storage, "removeItem">) {
  try {
    storage.removeItem(PENDING_TOKEN);
  } catch {
    // Nothing to forget.
  }
}

/** The QR carries the token after "#t=", which the browser never sends to the server. */
export function tokenFromHash(hash: string): string | null {
  const token = /^#t=([A-Za-z0-9_-]{20,80})$/.exec(hash)?.[1];
  return token ?? null;
}

export type Form = "phone" | "tablet";
export type Orient = "portrait" | "landscape";

/** Tablets keep the deck and a side panel together; phones switch tabs. */
export function viewport(
  width: number,
  height: number,
): { form: Form; orient: Orient } {
  return {
    form: Math.min(width, height) >= 600 ? "tablet" : "phone",
    orient: width > height ? "landscape" : "portrait",
  };
}

/** One line per moment, ready to paste next to the VOD. */
export function marksText(
  marks: readonly DeckMark[],
  fallback: string,
): string {
  return marks
    .map((m) => `${hms(m.at)} ${m.label.trim() || fallback}`)
    .join("\n");
}

export type Tone = "ok" | "warn" | "bad" | "faint";

export function targetTone(state: string): Tone {
  switch (state) {
    case "live":
    case "brb":
      return "ok";
    case "connecting":
    case "reconnecting":
    case "waiting":
    case "signal-lost":
      return "warn";
    case "error":
      return "bad";
    default:
      return "faint";
  }
}

/** Live time by the PC clock, so a phone with its clock off still counts right. */
export function liveElapsed(
  startedAt: number | null,
  pcNow: number,
  receivedAt: number,
  now: number,
): number {
  if (startedAt === null) return 0;
  return Math.max(0, pcNow + (now - receivedAt) - startedAt);
}

/** A chat line that @mentions the streamer by one of their names. */
export function mentions(text: string, handles: readonly string[]): boolean {
  const lower = text.toLowerCase();
  return handles.some((handle) => {
    let from = 0;
    for (;;) {
      const at = lower.indexOf(`@${handle}`, from);
      if (at < 0) return false;
      const after = lower[at + handle.length + 1];
      if (after === undefined || !/[\p{L}\p{N}_]/u.test(after)) return true;
      from = at + 1;
    }
  });
}

export function newComboId(random: () => number = Math.random): string {
  return `c_${Date.now().toString(36)}${Math.floor(random() * 36 ** 4).toString(36)}`;
}

/** Whether a step has what it needs to run; the PC drops the ones that do not. */
export function stepReady(step: DeckComboStep): boolean {
  switch (step.action) {
    case "scene":
      return !!step.scene?.trim();
    case "say":
      return !!step.text?.trim();
    case "pause":
      return !!step.platform;
    default:
      return true;
  }
}
