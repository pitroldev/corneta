import type { I18n, MessageKey } from "./i18n";
import { CHAT_PLATFORMS } from "../platforms";
import { pluralSuffix } from "./i18n/locale";
import { activityPeaks, type ClipSignal } from "./clipSuggestions";
import { sampleIndexAt } from "./replay";
import { SUB_KINDS } from "./lives";
import { historyTotals, historyTitles, summaryMetrics } from "./reportHistory";
import type {
  AlertKind,
  ChatBadge,
  ChatFragment,
  ChatHighlight,
  ChatPlatform,
  PlatformId,
  ReplayChatGap,
  ReplayChatMessage,
  SessionAlertEvent,
  SessionData,
  SessionFollowerSample,
  SessionMarker,
  SessionMeta,
  SessionRecording,
  SessionResourceApp,
  SessionSample,
  SessionSummary,
  SessionViewerSample,
  ViewerAudienceOrigin,
  ViewerAudienceStatus,
} from "./types";

/** Inject translation to avoid shared locale state between webviews. */
export type Translate = I18n["t"];

type RawLine = { kind?: string; [k: string]: unknown };

const REPLAY_FRAGMENT_KINDS = new Set<ChatFragment["kind"]>([
  "text",
  "emote",
  "gif",
  "sticker",
  "link",
  "mention",
  "cheer",
]);
const REPLAY_HIGHLIGHTS = new Set<ChatHighlight>([
  "first",
  "returning",
  "highlighted",
  "redeemed",
  "announcement",
  "effect",
  "pinned",
  "paid",
  "celebration",
  "error",
]);
const webUrl = (value: unknown): string | undefined =>
  typeof value === "string" &&
  /^https?:\/\/[^\s"<>]+$/.test(value) &&
  value.length <= 2048
    ? value
    : undefined;

/** Session files are editable; only known fragment kinds and web URLs come back. */
function replayFragments(value: unknown): ChatFragment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: ChatFragment[] = [];
  for (const raw of value.slice(0, 200)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const kind = item.k as ChatFragment["kind"];
    if (!REPLAY_FRAGMENT_KINDS.has(kind)) continue;
    out.push({
      kind,
      text: typeof item.t === "string" ? item.t.slice(0, 500) : undefined,
      url: webUrl(item.u),
    });
  }
  return out.length ? out : undefined;
}

function replayBadges(value: unknown): ChatBadge[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: ChatBadge[] = [];
  for (const raw of value.slice(0, 12)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    out.push({
      label: String(item.l ?? "").slice(0, 24),
      kind: String(item.k ?? "").slice(0, 24),
      url: webUrl(item.u),
    });
  }
  return out.length ? out : undefined;
}

const finiteMetric = (value: unknown, max = 100): number | undefined => {
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.max(0, Math.min(max, number))
    : undefined;
};

/** Revalidate process labels from editable files before rendering; never expose arbitrary paths or titles. */
function parseResourceApps(value: unknown): SessionResourceApp[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const apps: SessionResourceApp[] = [];
  for (const raw of value.slice(0, 3)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const name = (
      String(item.name ?? "")
        .split(/[\\/]/)
        .pop() ?? ""
    )
      .replace(/[\p{Cc}]/gu, "")
      .trim()
      .slice(0, 64);
    if (!name) continue;
    const appRef = String(item.appRef ?? name)
      .toLocaleLowerCase("en-US")
      .replace(/[^\p{L}\p{N}._ -]/gu, "")
      .trim()
      .slice(0, 64);
    if (!appRef) continue;
    apps.push({
      appRef,
      name,
      cpu: finiteMetric(item.cpu) ?? 0,
      memoryMb: finiteMetric(item.memoryMb, 1024 * 1024) ?? 0,
      gpu3d: finiteMetric(item.gpu3d ?? item.gpu3D),
      gpuEncode: finiteMetric(item.gpuEncode),
    });
  }
  return apps.length ? apps : undefined;
}

const audienceCount = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
const AUDIENCE_STATUSES = [
  "live",
  "offline",
  "unavailable",
  "embedded",
] as const;
const AUDIENCE_ORIGINS: readonly ViewerAudienceOrigin[] = [
  ...CHAT_PLATFORMS,
  "external",
];

function parseAudienceStartedAt(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 40) return undefined;
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  if (!match || !Number.isFinite(Date.parse(value))) return undefined;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [
    31,
    leap ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return month >= 1 && month <= 12 && day >= 1 && day <= monthDays[month - 1]
    ? value
    : undefined;
}

function parseViewerItems(value: unknown): SessionViewerSample["items"] {
  if (!Array.isArray(value)) return [];
  const items: SessionViewerSample["items"] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (
      typeof item.platform !== "string" ||
      !isChatPlatform(item.platform) ||
      typeof item.source !== "string"
    )
      continue;
    const audienceStatus = AUDIENCE_STATUSES.find(
      (status) => status === item.audienceStatus,
    );
    const audienceOrigin = AUDIENCE_ORIGINS.find(
      (origin) => origin === item.audienceOrigin,
    );
    const title =
      typeof item.title === "string"
        ? item.title
            .replace(/[\p{Cc}]/gu, "")
            .trim()
            .slice(0, 512) || undefined
        : undefined;
    const startedAt = parseAudienceStartedAt(item.startedAt);
    const embeddedViewers =
      audienceStatus === "embedded"
        ? audienceCount(item.embeddedViewers)
        : null;
    items.push({
      platform: item.platform,
      source: item.source,
      viewers:
        audienceStatus === "embedded" ||
        audienceStatus === "unavailable" ||
        audienceOrigin !== undefined
          ? null
          : audienceCount(item.viewers),
      ...(typeof item.live === "boolean" ? { live: item.live } : {}),
      ...(audienceStatus ? { audienceStatus } : {}),
      ...(audienceOrigin ? { audienceOrigin } : {}),
      ...(embeddedViewers !== null ? { embeddedViewers } : {}),
      ...(title ? { title } : {}),
      ...(startedAt ? { startedAt } : {}),
    });
  }
  return items;
}

/** Sources that report an audience status, which the legacy per-platform counters never did. */
const reportsAudience = (item: SessionViewerSample["items"][number]) =>
  item.audienceStatus !== undefined || item.audienceOrigin !== undefined;

function viewerTotal(
  rawTotal: unknown,
  items: SessionViewerSample["items"],
): number | null {
  if (!items.some(reportsAudience)) return audienceCount(rawTotal);
  // A partial total would invent a drop and a recovery spike during a native counter outage.
  if (
    items.some(
      (item) =>
        item.audienceStatus === "unavailable" ||
        (item.audienceStatus === "live" &&
          item.audienceOrigin === undefined &&
          item.viewers === null),
    )
  )
    return null;
  // The native journal uses zero for an unknown total; only measured counters can establish it.
  const counts = items.flatMap((item) =>
    item.viewers === null ? [] : [item.viewers],
  );
  return counts.length
    ? audienceCount(counts.reduce((sum, count) => sum + count, 0))
    : null;
}

function maxSegment(ids: Iterable<number>) {
  let max = 1;
  for (const id of ids) max = Math.max(max, id);
  return max;
}

function* journalLines(input: string | ArrayBuffer) {
  const bytes = typeof input === "string" ? null : new Uint8Array(input);
  const decoder = new TextDecoder();
  let start = 0;
  while (start < (bytes?.length ?? (input as string).length)) {
    const index = bytes
      ? bytes.indexOf(10, start)
      : (input as string).indexOf("\n", start);
    const end = index < 0 ? undefined : index;
    const line = bytes
      ? decoder.decode(bytes.subarray(start, end))
      : (input as string).slice(start, end);
    if (line.trim()) yield line;
    if (index < 0) break;
    start = index + 1;
  }
}

export function parseSession(
  ndjson: string | ArrayBuffer,
  t: Translate,
): SessionData | null {
  const lines = journalLines(ndjson);
  let meta: SessionMeta | null = null;
  const samples: SessionSample[] = [];
  const markers: SessionMarker[] = [];
  const viewerSamples: SessionViewerSample[] = [];
  const followerSamples: SessionFollowerSample[] = [];
  const alertEvents: SessionAlertEvent[] = [];
  const recs = new Map<number, SessionRecording>();
  const clockJumps: SessionData["clockJumps"] = [];
  let unrecordedReason: string | undefined;
  let offsetMs = 0;
  let endedAt: number | undefined;

  for (const line of lines) {
    let o: RawLine;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o.kind === "meta") {
      meta = {
        id: String(o.id),
        startedAt: Number(o.startedAt),
        durationSec: 0,
        mode: (o.mode ?? "per-platform") as SessionMeta["mode"],
        platforms: (o.platforms ?? []) as SessionMeta["platforms"],
      };
    } else if (o.kind === "sample") {
      const ts = Number(o.t);
      if (!Number.isFinite(ts)) continue;
      samples.push({
        t: ts,
        cpu: o.cpu == null ? undefined : Number(o.cpu),
        gpu: o.gpu == null ? undefined : Number(o.gpu),
        memoryPct: o.memoryPct == null ? undefined : finiteMetric(o.memoryPct),
        apps: parseResourceApps(o.apps),
        obs: o.obs == null ? undefined : (o.obs as SessionSample["obs"]),
        chat: o.chat == null ? undefined : Number(o.chat),
        chatBy:
          o.chatBy == null ? undefined : (o.chatBy as Record<string, number>),
        targets: (o.targets ?? []) as SessionSample["targets"],
      });
    } else if (o.kind === "viewers") {
      const ts = Number(o.t);
      if (!Number.isFinite(ts)) continue;
      const items = parseViewerItems(o.items);
      viewerSamples.push({
        t: ts,
        total: viewerTotal(o.total, items),
        items,
      });
    } else if (o.kind === "followers") {
      const ts = Number(o.t);
      if (!Number.isFinite(ts)) continue;
      followerSamples.push({
        t: ts,
        items: (o.items ?? []) as SessionFollowerSample["items"],
      });
    } else if (o.kind === "alert") {
      const ts = Number(o.t);
      if (!Number.isFinite(ts)) continue;
      alertEvents.push({
        t: ts,
        platform: o.platform as ChatPlatform,
        source: o.source == null ? undefined : String(o.source),
        kind: o.alertKind as AlertKind,
        user: String(o.user ?? t("analysis.parse.alert.userFallback")),
        amount: o.amount == null ? undefined : Number(o.amount),
      });
    } else if (o.kind === "marker") {
      const ts = Number(o.t);
      if (Number.isFinite(ts))
        markers.push({
          t: ts,
          label: String(o.label ?? t("analysis.parse.marker.labelFallback")),
        });
    } else if (o.kind === "recording") {
      const ts = Number(o.t);
      const seg = Number(o.seg) || 1;
      if (!Number.isFinite(ts)) continue;
      recs.set(seg, {
        seg,
        t: ts,
        path: String(o.path ?? ""),
        codec: String(o.codec ?? "h264"),
        estimated: o.estimated === true,
        // The initial anchor is also a sync point, including for short segments with no recSync.
        syncs: [{ t: ts, out: 0 }],
        endT: ts,
        finalized: false,
      });
    } else if (o.kind === "recSync") {
      const ts = Number(o.t);
      const out = Number(o.out);
      const r = recs.get(Number(o.seg) || 1);
      if (r && Number.isFinite(ts) && Number.isFinite(out)) {
        r.syncs.push({ t: ts, out });
        if (ts > r.endT) r.endT = ts;
      }
    } else if (o.kind === "recEnd") {
      const ts = Number(o.t);
      // Boot recovery emits recEnd without a segment ID; apply it to the last open segment.
      const seg = o.seg == null ? maxSegment(recs.keys()) : Number(o.seg) || 1;
      const r = recs.get(seg);
      if (r) {
        if (Number.isFinite(ts) && ts > r.endT) r.endT = ts;
        r.reason = o.reason == null ? undefined : String(o.reason);
      } else if (o.reason != null) {
        unrecordedReason = String(o.reason);
      }
    } else if (o.kind === "recFinalized") {
      const r = recs.get(Number(o.seg) || 1);
      if (r) r.finalized = true;
    } else if (o.kind === "clockJump") {
      const ts = Number(o.t);
      const delta = Number(o.delta);
      if (Number.isFinite(ts) && Number.isFinite(delta))
        clockJumps.push({ t: ts, delta, samples: samples.length });
    } else if (o.kind === "offset") {
      // The last offset wins in append-only files; clamp values from manually edited reports.
      const ms = Number(o.ms);
      if (Number.isFinite(ms))
        offsetMs = Math.max(-30_000, Math.min(30_000, ms));
    } else if (o.kind === "end") {
      const e = Number(o.endedAt);
      // Use the first valid end: later annotations and legacy recovery records must not extend the session.
      if (Number.isFinite(e))
        endedAt = endedAt == null ? e : Math.min(endedAt, e);
    }
  }

  if (!meta || !Number.isFinite(meta.startedAt)) return null;
  const last = samples.length ? samples[samples.length - 1].t : meta.startedAt;
  // Only an end record sets endedAt, preventing partial reports from entering the completed-summary cache.
  meta.endedAt = endedAt;
  // Setting the clock of the computer in the middle makes no live longer or shorter.
  const movedMs = clockJumps.reduce((sum, { delta }) => sum + delta, 0);
  meta.durationSec = Math.max(
    0,
    Math.round(((endedAt ?? last) - movedMs - meta.startedAt) / 1000),
  );
  // Recover an unclosed segment to the last observed sample instead of dropping the entire replay.
  for (const r of recs.values()) {
    if (r.endT <= r.t) r.endT = Math.max(endedAt ?? last, r.t);
  }

  return {
    meta,
    samples,
    markers,
    viewerSamples,
    followerSamples,
    alertEvents,
    recordings: [...recs.values()].sort((a, b) => a.t - b.t),
    unrecordedReason: recs.size ? undefined : unrecordedReason,
    clockJumps,
    offsetMs,
  };
}

/** On the clock of the computer: the end of a live, or the last word of one that has not ended. */
export const lastMoment = ({
  meta,
  samples,
}: Pick<SessionData, "meta" | "samples">): number =>
  meta.endedAt ?? samples[samples.length - 1]?.t ?? meta.startedAt;

// Each cutoff is a message count in journal order. Wall clocks can jump during a session.
interface RemovalCutoffs {
  all?: number;
  message?: Map<string, number>;
  user?: Map<string, number>;
  author?: Map<string, number>;
  fallback?: Map<string, number>;
}

/** Apply moderation deletions while parsing chat so consumers cannot accidentally expose deleted messages. */
export function parseChatSession(ndjson: string | ArrayBuffer): {
  messages: ReplayChatMessage[];
  gaps: ReplayChatGap[];
} {
  const messages: ReplayChatMessage[] = [];
  const gaps: ReplayChatGap[] = [];
  const deleted = new Set<string>();
  const removals = new Map<string, Map<string, RemovalCutoffs>>();
  const authorIds: (string | undefined)[] = [];
  for (const line of journalLines(ndjson)) {
    const raw = line.trim();
    if (!raw) continue;
    let o: RawLine;
    try {
      o = JSON.parse(raw);
    } catch {
      continue;
    }
    const t = Number(o.t);
    if (!Number.isFinite(t)) continue;
    if (o.unavailable === true) return { messages: [], gaps: [] };
    if (o.moderation && typeof o.moderation === "object") {
      const d = o.moderation as RawLine;
      if (typeof d.platform !== "string" || typeof d.source !== "string")
        continue;
      let channels = removals.get(d.platform);
      if (!channels) {
        channels = new Map();
        removals.set(d.platform, channels);
      }
      let cutoffs = channels.get(d.source);
      if (!cutoffs) {
        cutoffs = {};
        channels.set(d.source, cutoffs);
      }
      const count = messages.length;
      if (d.scope === "message" && typeof d.nativeId === "string" && d.nativeId)
        (cutoffs.message ??= new Map()).set(d.nativeId, count);
      if (d.scope === "all") cutoffs.all = count;
      if (d.scope === "user") {
        if (typeof d.authorId === "string" && d.authorId)
          (cutoffs.user ??= new Map()).set(d.authorId, count);
        if (d.author) {
          const scope = d.authorId ? "fallback" : "author";
          (cutoffs[scope] ??= new Map()).set(
            String(d.author).toLowerCase(),
            count,
          );
        }
      }
    } else if (o.del != null) {
      deleted.add(String(o.del));
    } else if (o.gap != null) {
      gaps.push({ t, from: Number(o.gap) || t });
    } else if (o.m != null) {
      authorIds.push(o.u == null ? undefined : String(o.u));
      messages.push({
        t,
        p: String(o.p ?? "twitch") as ReplayChatMessage["p"],
        s: String(o.s ?? ""),
        a: String(o.a ?? ""),
        c: o.c == null ? undefined : String(o.c),
        m: String(o.m),
        i: o.i == null ? undefined : String(o.i),
        f: replayFragments(o.f),
        b: replayBadges(o.b),
        h: REPLAY_HIGHLIGHTS.has(o.h as ChatHighlight)
          ? (o.h as ChatHighlight)
          : undefined,
        r:
          o.r && typeof o.r === "object"
            ? {
                author: String((o.r as Record<string, unknown>).a ?? "").slice(
                  0,
                  100,
                ),
                text: String((o.r as Record<string, unknown>).m ?? "").slice(
                  0,
                  500,
                ),
              }
            : undefined,
        me: o.me === true || undefined,
        sys: o.sys === true || undefined,
      });
    }
  }
  if (deleted.size || removals.size) {
    for (let index = 0; index < messages.length; index++) {
      const m = messages[index];
      if (deleted.size && m.i && deleted.has(m.i)) {
        m.deleted = true;
        continue;
      }
      const cutoffs = removals.get(m.p)?.get(m.s);
      if (!cutoffs) continue;
      const author = authorIds[index];
      if (
        index < (cutoffs.all ?? 0) ||
        (m.i && index < (cutoffs.message?.get(m.i) ?? 0)) ||
        index < (cutoffs.author?.get(m.a.toLowerCase()) ?? 0) ||
        (author
          ? index < (cutoffs.user?.get(author) ?? 0)
          : index < (cutoffs.fallback?.get(m.a.toLowerCase()) ?? 0))
      )
        m.deleted = true;
    }
  }
  messages.sort((a, b) => a.t - b.t);
  return { messages, gaps };
}

export const timeAxis = (d: SessionData): number[] => d.samples.map((s) => s.t);
export const cpuSeries = (d: SessionData): (number | null)[] =>
  d.samples.map((s) => s.cpu ?? null);
export const gpuSeries = (d: SessionData): (number | null)[] =>
  d.samples.map((s) => s.gpu ?? null);
export const memorySeries = (d: SessionData): (number | null)[] =>
  d.samples.map((s) => s.memoryPct ?? null);
export function bitrateSeries(
  d: SessionData,
  targetId: string,
): (number | null)[] {
  return d.samples.map((s) => {
    const t = s.targets.find((x) => x.id === targetId);
    return t ? t.bitrate : null;
  });
}
export const hasObs = (d: SessionData): boolean =>
  d.samples.some((s) => s.obs != null);
export const obsRenderSeries = (d: SessionData): (number | null)[] =>
  d.samples.map((s) => (s.obs ? s.obs.avgRenderMs : null));

export const viewerSeries = (d: SessionData): (number | null)[] =>
  d.viewerSamples.map((s) => s.total);

/** When each sample was taken, on a clock that nobody sets. */
function steadyTimes({ samples, clockJumps }: SessionData): number[] {
  let next = 0;
  let moved = 0;
  return samples.map(({ t }, i) => {
    for (; clockJumps[next] && clockJumps[next].samples <= i; next++)
      moved += clockJumps[next].delta;
    return t - moved;
  });
}

const minutesOn = ({ meta }: SessionData): number =>
  Math.max(1, meta.durationSec / 60);

/** The messages of the minute before each sample: a busy couple of seconds says little about a whole minute. */
function chatPace(
  d: SessionData,
  messages: (sample: SessionSample) => number,
): (number | null)[] {
  const { samples } = d;
  const times = steadyTimes(d);
  let first = 0;
  let sum = 0;
  return samples.map((sample, i) => {
    sum += messages(sample);
    for (; times[first] <= times[i] - 60_000; first++)
      sum -= messages(samples[first]);
    // A missing chat field means unmeasured, not zero.
    return sample.chat == null ? null : sum;
  });
}
export const chatRateSeries = (d: SessionData): (number | null)[] =>
  chatPace(d, (sample) => sample.chat ?? 0);
export const hasChat = (d: SessionData): boolean =>
  d.samples.some((s) => (s.chat ?? 0) > 0);

export function viewerSeriesFor(
  d: SessionData,
  key: string,
): (number | null)[] {
  return d.viewerSamples.map(
    (s) =>
      s.items.find((i) => channelKey(i.platform, i.source) === key)?.viewers ??
      null,
  );
}

/** With chat measured but no per-channel counts, this channel had zero messages. */
export const chatRateSeriesFor = (
  d: SessionData,
  key: string,
): (number | null)[] => chatPace(d, (sample) => sample.chatBy?.[key] ?? 0);

export interface ReportEvent {
  t: number;
  kind:
    | "start"
    | "end"
    | "reconnect"
    | "error"
    | "recover"
    | "cpu"
    | "marker"
    | "signal";
  label: string;
}

const isProblemState = (state: string): boolean =>
  state === "reconnecting" || state === "error" || state === "signal-lost";

export interface ProblemWindow {
  tStart: number;
  tEnd: number;
  durationSec: number;
  signals: string[];
  cause: string;
  /** Stable cause classification, independent of localized cause text. */
  causeKind:
    | "app"
    | "render"
    | "encoding"
    | "local"
    | "network"
    | "platform"
    | "signal"
    | "unknown";
  /** Correlation is at most probable, never confirmed. */
  confidence: "high" | "medium" | "low";
  advice: string;
  targetName?: string;
  contributingApp?: string;
  affected: string[];
  totalTargets: number;
  confirm: string;
}

export interface ViewerStats {
  peak: number;
  avg: number;
  start: number;
  end: number;
  hasData: boolean;
}

export interface ChannelStats {
  key: string;
  platform: ChatPlatform;
  source: string;
  viewers: { peak: number; avg: number; last: number; hasData: boolean };
  audience?: {
    status?: ViewerAudienceStatus;
    origin?: ViewerAudienceOrigin;
    embeddedViewers?: number;
    title?: string;
    startedAt?: string;
    live?: boolean;
  };
  /** Share of concurrent audience, 0–100; null when audience was not measured. */
  sharePct: number | null;
  followers: {
    /** Counter-derived follower gains are net and may be negative. */
    gained: number;
    total: number | null;
    /** counter is the authoritative net delta; alerts are gross event counts. */
    from: "counter" | "alerts" | null;
    hasData: boolean;
  };
  chat: { total: number; perMin: number; hasData: boolean };
  alerts: {
    total: number;
    subs: number;
    bits: number;
    raids: number;
    follows: number;
    hasData: boolean;
  };
}

export interface ChannelBreakdown {
  channels: ChannelStats[];
  hasChatByChannel: boolean;
  /** Keep unattributable alerts separate rather than guessing their channel. */
  unattributedAlerts: number;
  /** Total follower gain; null when no source can measure it. */
  followersGained: number | null;
  /** Counter-derived totals are net and must be labeled accordingly. */
  followersNet: boolean;
}

export interface ChatStats {
  total: number;
  peakPerMin: number;
  avgPerMin: number;
  hasData: boolean;
}

export interface AlertStats {
  total: number;
  byKind: Record<string, number>;
  subs: number;
  bits: number;
  raids: number;
  raidViewers: number;
  topRaid?: { user: string; amount: number };
  hasData: boolean;
}

export interface Highlight {
  t: number;
  kind: "chat" | "raid" | "viewers" | "alert";
  reason: string;
  score: number;
}

export interface ReportAnalysis {
  events: ReportEvent[];
  windows: ProblemWindow[];
  verdict: { tone: "ok" | "warn" | "bad"; title: string; detail: string };
  historyTitle?: keyof typeof historyTitles;
  avgCpu: number | null;
  maxCpu: number | null;
  avgGpu: number | null;
  maxGpu: number | null;
  avgMemory: number | null;
  maxMemory: number | null;
  perTarget: {
    id: string;
    name: string;
    platformId: PlatformId;
    avgBitrate: number;
    minBitrate: number;
    maxDropped: number;
    reconnects: number;
  }[];
  viewers: ViewerStats;
  chat: ChatStats;
  alerts: AlertStats;
  byChannel: ChannelBreakdown;
  highlights: Highlight[];
}

const CPU_HIGH = 92;
const BITRATE_DROP = 0.6;
const OBS_CONGEST = 0.3;
const OBS_RENDER_MS = 25;
const APP_GPU_PRESSURE = 80;
const APP_CPU_PRESSURE = 70;
const MEMORY_PRESSURE = 92;
const APP_MEMORY_MB = 2048;
// Soft symptoms must persist before becoming incidents; a single sample is insufficient.
const SOFT_WINDOW_MIN_MS = 10_000;
// Ignore bitrate warm-up while FFmpeg's average rises from zero.
const WARMUP_LIVE_SAMPLES = 8;
// Reconnection before a destination first goes live is setup, not an outage.

const maxOf = (a: number[]) => a.reduce((m, v) => (v > m ? v : m), -Infinity);
const minOf = (a: number[]) => a.reduce((m, v) => (v < m ? v : m), Infinity);

interface TargetCtx {
  everLive: boolean;
  warm: boolean;
}

function targetCtxs(
  samples: SessionSample[],
): Array<Record<string, TargetCtx>> {
  const everLive: Record<string, boolean> = {};
  const liveRun: Record<string, number> = {};
  return samples.map((s) => {
    const m: Record<string, TargetCtx> = {};
    for (const t of s.targets) {
      if (t.state === "live") {
        everLive[t.id] = true;
        liveRun[t.id] = (liveRun[t.id] ?? 0) + 1;
      } else {
        liveRun[t.id] = 0;
      }
      m[t.id] = {
        everLive: everLive[t.id] ?? false,
        warm: (liveRun[t.id] ?? 0) > WARMUP_LIVE_SAMPLES,
      };
    }
    return m;
  });
}

/** Compute median bitrate only from warmed-up samples. */
function typicalBitrates(
  samples: SessionSample[],
  ctxs: Array<Record<string, TargetCtx>>,
): Record<string, number> {
  const byId: Record<string, number[]> = {};
  samples.forEach((s, i) => {
    for (const t of s.targets)
      if (t.state === "live" && ctxs[i][t.id]?.warm)
        (byId[t.id] ??= []).push(t.bitrate);
  });
  const out: Record<string, number> = {};
  for (const [id, arr] of Object.entries(byId)) {
    arr.sort((a, b) => a - b);
    out[id] = arr[Math.floor(arr.length / 2)] ?? 0;
  }
  return out;
}

function isBad(
  s: SessionSample,
  typical: Record<string, number>,
  ctx: Record<string, TargetCtx>,
  previous?: SessionSample,
): boolean {
  for (const t of s.targets) {
    if (isProblemState(t.state) && ctx[t.id]?.everLive) return true;
    const typ = typical[t.id];
    if (
      t.state === "live" &&
      ctx[t.id]?.warm &&
      typ &&
      t.bitrate < typ * BITRATE_DROP
    )
      return true;
  }
  // High CPU or GPU usage alone is context, not evidence that the stream degraded.
  if (
    s.obs &&
    (s.obs.congestion > OBS_CONGEST || s.obs.avgRenderMs > OBS_RENDER_MS)
  )
    return true;
  // OBS counters are cumulative; only deltas indicate new frame loss.
  if (
    counterRise(previous?.obs?.renderSkipped, s.obs?.renderSkipped) > 0 ||
    counterRise(previous?.obs?.outputSkipped, s.obs?.outputSkipped) > 0 ||
    s.targets.some(
      (target) =>
        counterRise(
          previous?.targets.find((item) => item.id === target.id)?.dropped,
          target.dropped,
        ) > 0,
    )
  )
    return true;
  return false;
}

const counterRise = (previous?: number, current?: number): number =>
  previous != null && current != null && current >= previous
    ? current - previous
    : 0;

function counterIncrease(
  samples: SessionSample[],
  previous: SessionSample | undefined,
  pick: (sample: SessionSample) => number | undefined,
): { total: number; firstAt?: number } {
  let before = previous ? pick(previous) : undefined;
  let total = 0;
  let firstAt: number | undefined;
  for (const sample of samples) {
    const current = pick(sample);
    const increase = counterRise(before, current);
    if (increase > 0 && firstAt == null) firstAt = sample.t;
    total += increase;
    before = current;
  }
  return { total, firstAt };
}

function targetDroppedIncrease(
  samples: SessionSample[],
  previous?: SessionSample,
): { total: number; firstAt?: number } {
  const before = new Map(
    previous?.targets.map((target) => [target.id, target.dropped]),
  );
  let total = 0;
  let firstAt: number | undefined;
  for (const sample of samples) {
    for (const target of sample.targets) {
      const increase = counterRise(before.get(target.id), target.dropped);
      if (increase > 0 && firstAt == null) firstAt = sample.t;
      total += increase;
      before.set(target.id, target.dropped);
    }
  }
  return { total, firstAt };
}

interface AppPressure {
  appRef: string;
  name: string;
  resource: "gpu" | "cpu" | "memory";
  value: number;
  firstAt: number;
}

/** Attribute process pressure only when usage is exceptional, not merely high in the ranked list. */
function dominantAppPressure(
  slice: SessionSample[],
  impactAt: number,
): AppPressure | undefined {
  const maxMemoryPct = Math.max(
    0,
    ...slice.map((sample) => sample.memoryPct ?? 0),
  );
  const candidates = new Map<string, AppPressure>();
  const record = (candidate: AppPressure) => {
    const key = `${candidate.appRef}\u0000${candidate.resource}`;
    const existing = candidates.get(key);
    if (!existing) {
      candidates.set(key, candidate);
      return;
    }
    existing.value = Math.max(existing.value, candidate.value);
    existing.firstAt = Math.min(existing.firstAt, candidate.firstAt);
  };
  for (const sample of slice) {
    // Allow a small timing margin for sparse process samples; observations outside it are not causal evidence.
    if (Math.abs(sample.t - impactAt) > 10_000) continue;
    for (const app of sample.apps ?? []) {
      if ((app.gpu3d ?? 0) >= APP_GPU_PRESSURE) {
        record({
          appRef: app.appRef,
          name: app.name,
          resource: "gpu",
          value: app.gpu3d ?? 0,
          firstAt: sample.t,
        });
      }
      if (app.cpu >= APP_CPU_PRESSURE) {
        record({
          appRef: app.appRef,
          name: app.name,
          resource: "cpu",
          value: app.cpu,
          firstAt: sample.t,
        });
      }
      if (maxMemoryPct >= MEMORY_PRESSURE && app.memoryMb >= APP_MEMORY_MB) {
        record({
          appRef: app.appRef,
          name: app.name,
          resource: "memory",
          value: app.memoryMb,
          firstAt: sample.t,
        });
      }
    }
  }
  return [...candidates.values()].sort((a, b) => {
    const normalized = (item: AppPressure) =>
      item.resource === "memory"
        ? Math.min(100, (item.value / 4096) * 100)
        : item.value;
    return normalized(b) - normalized(a);
  })[0];
}

interface WhyInput {
  causeKind: ProblemWindow["causeKind"];
  app?: AppPressure;
  ownApp?: AppPressure;
  firstImpactAt?: number;
  renderSkipped: number;
  outputSkipped: number;
  renderLag: boolean;
  maxRenderMs: number;
  targetDropped: number;
  reconnect: boolean;
  bitrateDrop: boolean;
  affected: string[];
  totalTargets: number;
  maxCpu: number;
  maxGpu: number;
  maxMemoryPct: number;
  congestionPct: number;
}

/** Build an evidence chain: resource pressure, observed degradation, and unaffected paths. Omit unsupported steps. */
function whyBullets(w: WhyInput, t: Translate): string[] {
  const pct = (v: number) => Math.round(v);
  const gb = (mb: number) => Math.max(0.1, Math.round((mb / 1024) * 10) / 10);
  const delay = () => {
    const at = w.app?.firstAt;
    if (at == null || w.firstImpactAt == null || w.firstImpactAt - at < 1500)
      return t("analysis.why.delay.same");
    return t("analysis.why.delay.after", {
      sec: Math.round((w.firstImpactAt - at) / 1000),
    });
  };
  const effect = (withDelay: boolean): string | undefined => {
    const k = withDelay ? "effect" : "mech";
    if (w.renderSkipped > 0)
      return t(`analysis.why.${k}.render` as MessageKey, {
        delay: delay(),
        count: Math.round(w.renderSkipped),
      });
    if (w.outputSkipped > 0)
      return t(`analysis.why.${k}.encode` as MessageKey, {
        delay: delay(),
        count: Math.round(w.outputSkipped),
      });
    if (w.renderLag)
      return t(`analysis.why.${k}.renderLag` as MessageKey, {
        delay: delay(),
        ms: pct(w.maxRenderMs),
      });
    if (w.targetDropped > 0)
      return t(`analysis.why.${k}.dropped` as MessageKey, {
        delay: delay(),
        count: Math.round(w.targetDropped),
      });
    return undefined;
  };
  // For local causes, reduced bitrate can be a consequence; only reconnection adds independent network evidence.
  const scope = (pcSide: boolean) =>
    w.affected.length === 1 && w.totalTargets > 1
      ? t("analysis.why.scope.oneTarget", { target: w.affected[0] })
      : w.reconnect || (!pcSide && w.bitrateDrop)
        ? t("analysis.why.scope.allTargets")
        : t("analysis.why.scope.pcOnly");
  const machine = () => {
    if (w.ownApp) {
      const who = w.ownApp.appRef === "obs" ? "obs" : "corneta";
      const res = w.ownApp.resource === "gpu" ? "gpu" : "cpu";
      return t(`analysis.why.own.${who}.${res}` as MessageKey, {
        pct: pct(w.ownApp.value),
      });
    }
    if (w.maxGpu > CPU_HIGH)
      return t("analysis.why.machine.gpu", { pct: pct(w.maxGpu) });
    if (w.maxCpu > CPU_HIGH)
      return t("analysis.why.machine.cpu", { pct: pct(w.maxCpu) });
    if (w.maxMemoryPct >= MEMORY_PRESSURE)
      return t("analysis.why.machine.memory", { pct: pct(w.maxMemoryPct) });
    return t("analysis.why.machine.headroom");
  };

  const out: string[] = [];
  const push = (v: string | undefined) => {
    if (v) out.push(v);
  };
  const target = w.affected[0] ?? "";
  switch (w.causeKind) {
    case "app": {
      const a = w.app;
      if (!a) break;
      push(
        a.resource === "memory"
          ? t("analysis.why.app.memory", {
              app: a.name,
              gb: gb(a.value),
              pct: pct(w.maxMemoryPct),
            })
          : t(`analysis.why.app.${a.resource}` as MessageKey, {
              app: a.name,
              pct: pct(a.value),
            }),
      );
      push(effect(true));
      push(scope(true));
      break;
    }
    case "render":
    case "encoding":
      push(effect(false));
      push(machine());
      push(scope(true));
      break;
    case "local":
      push(t("analysis.why.local.congested", { pct: pct(w.congestionPct) }));
      push(t("analysis.why.local.beforeInternet"));
      break;
    case "network":
      push(
        w.reconnect
          ? t("analysis.why.network.reconnect", {
              targets: w.affected.join(", "),
            })
          : t("analysis.why.network.bitrate"),
      );
      push(t("analysis.why.network.pcFine"));
      push(t("analysis.why.network.limit"));
      break;
    case "platform":
      push(t("analysis.why.scope.oneTarget", { target }));
      push(t("analysis.why.network.pcFine"));
      push(t("analysis.why.platform.limit", { target }));
      break;
    case "signal":
      push(t("analysis.why.signal.stopped"));
      push(t("analysis.why.signal.blank"));
      break;
    default:
      break;
  }
  return out;
}

function buildWindow(
  slice: SessionSample[],
  sliceCtxs: Array<Record<string, TargetCtx>>,
  totalTargets: number,
  typical: Record<string, number>,
  t: Translate,
  previous?: SessionSample,
): ProblemWindow {
  const tStart = slice[0].t;
  const tEnd = slice[slice.length - 1].t;
  let maxCpu = 0;
  let maxGpu = 0;
  let maxCongestion = 0;
  let maxRenderMs = 0;
  let maxMemoryPct = 0;
  let reconnect = false;
  let bitrateDrop = false;
  let signalLost = false;
  const affected = new Set<string>();

  slice.forEach((s, i) => {
    if (s.cpu != null) maxCpu = Math.max(maxCpu, s.cpu);
    if (s.gpu != null) maxGpu = Math.max(maxGpu, s.gpu);
    if (s.memoryPct != null) maxMemoryPct = Math.max(maxMemoryPct, s.memoryPct);
    if (s.obs) {
      maxCongestion = Math.max(maxCongestion, s.obs.congestion);
      maxRenderMs = Math.max(maxRenderMs, s.obs.avgRenderMs);
    }
    for (const tg of s.targets) {
      const ctx = sliceCtxs[i][tg.id];
      const typ = typical[tg.id];
      if (tg.state === "signal-lost") {
        signalLost = true;
        affected.add(tg.name);
      } else if (
        (tg.state === "reconnecting" || tg.state === "error") &&
        ctx?.everLive
      ) {
        reconnect = true;
        affected.add(tg.name);
      }
      if (
        tg.state === "live" &&
        ctx?.warm &&
        typ &&
        tg.bitrate < typ * BITRATE_DROP
      ) {
        bitrateDrop = true;
        affected.add(tg.name);
      }
    }
  });

  const cpuHigh = maxCpu > CPU_HIGH;
  const gpuHigh = maxGpu > CPU_HIGH;
  const congested = maxCongestion > OBS_CONGEST;
  const renderLag = maxRenderMs > OBS_RENDER_MS;
  const singleTarget = affected.size === 1 && totalTargets > 1;
  const renderSkipped = counterIncrease(
    slice,
    previous,
    (sample) => sample.obs?.renderSkipped,
  );
  const outputSkipped = counterIncrease(
    slice,
    previous,
    (sample) => sample.obs?.outputSkipped,
  );
  const targetDropped = targetDroppedIncrease(slice, previous);
  const firstRenderLagAt = slice.find(
    (sample) => (sample.obs?.avgRenderMs ?? 0) > OBS_RENDER_MS,
  )?.t;
  const firstImpactAt = [
    renderSkipped.firstAt,
    outputSkipped.firstAt,
    targetDropped.firstAt,
    firstRenderLagAt,
  ]
    .filter((value): value is number => value != null)
    .sort((a, b) => a - b)[0];
  const appPressure =
    firstImpactAt == null
      ? undefined
      : dominantAppPressure(
          previous ? [previous, ...slice] : slice,
          firstImpactAt,
        );
  const appCanExplain =
    appPressure != null &&
    appPressure.appRef !== "obs" &&
    appPressure.appRef !== "corneta" &&
    (renderSkipped.total > 0 ||
      outputSkipped.total > 0 ||
      renderLag ||
      targetDropped.total > 0);

  const rawSignals: string[] = [];
  if (signalLost) rawSignals.push(t("analysis.signal.obsSignalLost"));
  if (!signalLost && appCanExplain && appPressure?.resource === "gpu")
    rawSignals.push(
      t("analysis.signal.appGpu", {
        app: appPressure.name,
        pct: Math.round(appPressure.value),
      }),
    );
  if (!signalLost && appCanExplain && appPressure?.resource === "cpu")
    rawSignals.push(
      t("analysis.signal.appCpu", {
        app: appPressure.name,
        pct: Math.round(appPressure.value),
      }),
    );
  if (!signalLost && appCanExplain && appPressure?.resource === "memory")
    rawSignals.push(
      t("analysis.signal.appMemory", {
        app: appPressure.name,
        gb: Math.max(0.1, Math.round((appPressure.value / 1024) * 10) / 10),
      }),
    );
  if (renderSkipped.total > 0)
    rawSignals.push(
      t("analysis.signal.renderSkipped", {
        count: Math.round(renderSkipped.total),
      }),
    );
  if (outputSkipped.total > 0)
    rawSignals.push(
      t("analysis.signal.outputSkipped", {
        count: Math.round(outputSkipped.total),
      }),
    );
  if (targetDropped.total > 0)
    rawSignals.push(
      t("analysis.signal.targetDropped", {
        count: Math.round(targetDropped.total),
      }),
    );
  if (reconnect)
    rawSignals.push(
      t("analysis.signal.reconnected", { targets: [...affected].join(", ") }),
    );
  if (bitrateDrop) rawSignals.push(t("analysis.signal.bitrateDrop"));
  if (cpuHigh && !appCanExplain)
    rawSignals.push(t("analysis.signal.cpu", { pct: Math.round(maxCpu) }));
  if (gpuHigh && !appCanExplain)
    rawSignals.push(t("analysis.signal.gpu", { pct: Math.round(maxGpu) }));
  if (maxMemoryPct >= MEMORY_PRESSURE && !appCanExplain)
    rawSignals.push(
      t("analysis.signal.memory", { pct: Math.round(maxMemoryPct) }),
    );
  if (renderLag)
    rawSignals.push(
      t("analysis.signal.obsRender", { ms: Math.round(maxRenderMs) }),
    );
  if (congested)
    rawSignals.push(
      t("analysis.signal.obsCongested", {
        pct: Math.round(maxCongestion * 100),
      }),
    );

  let cause = t("analysis.cause.unknown");
  let causeKind: ProblemWindow["causeKind"] = "unknown";
  let confidence: ProblemWindow["confidence"] = "low";
  let advice = t("analysis.advice.unknown");
  let confirm = t("analysis.confirm.unknown");
  let contributingApp: string | undefined;
  if (signalLost) {
    cause = t("analysis.cause.signal");
    causeKind = "signal";
    confidence = "high";
    advice = t("analysis.advice.signal");
    confirm = t("analysis.confirm.signal");
  } else if (appCanExplain && appPressure) {
    cause = t(`analysis.cause.app.${appPressure.resource}` as MessageKey, {
      app: appPressure.name,
    });
    causeKind = "app";
    confidence =
      renderSkipped.total > 0 || outputSkipped.total > 0 ? "high" : "medium";
    advice = t(`analysis.advice.app.${appPressure.resource}` as MessageKey, {
      app: appPressure.name,
    });
    contributingApp = appPressure.name;
    confirm = t(`analysis.confirm.app.${appPressure.resource}` as MessageKey, {
      app: appPressure.name,
    });
  } else if (renderSkipped.total > 0) {
    cause = t("analysis.cause.render");
    causeKind = "render";
    confidence = "high";
    advice = t("analysis.advice.render");
    confirm = t("analysis.confirm.render");
  } else if (outputSkipped.total > 0) {
    cause = t("analysis.cause.encoding");
    causeKind = "encoding";
    confidence = "high";
    advice = t("analysis.advice.encoding");
    confirm = t("analysis.confirm.encoding");
  } else if (renderLag) {
    if (cpuHigh || gpuHigh || maxMemoryPct >= MEMORY_PRESSURE) {
      cause = t("analysis.cause.encoding");
      causeKind = "encoding";
      confidence = "medium";
      advice = t("analysis.advice.encoding");
      confirm = t("analysis.confirm.encoding");
    } else {
      cause = t("analysis.cause.render");
      causeKind = "render";
      confidence = "medium";
      advice = t("analysis.advice.render");
      confirm = t("analysis.confirm.render");
    }
  } else if (congested) {
    cause = t("analysis.cause.local");
    causeKind = "local";
    confidence = "medium";
    advice = t("analysis.advice.local");
    confirm = t("analysis.confirm.local");
  } else if ((bitrateDrop || reconnect) && !singleTarget) {
    cause = t("analysis.cause.network");
    causeKind = "network";
    confidence = "low";
    advice = t("analysis.advice.network");
    confirm = t("analysis.confirm.network");
  } else if (singleTarget) {
    cause = t("analysis.cause.platform", { target: [...affected][0] });
    causeKind = "platform";
    confidence = "low";
    advice = t("analysis.advice.platform");
    confirm = t("analysis.confirm.platform", { target: [...affected][0] });
  }

  const ownApp =
    appPressure &&
    !appCanExplain &&
    (appPressure.appRef === "obs" || appPressure.appRef === "corneta") &&
    appPressure.resource !== "memory"
      ? appPressure
      : undefined;
  const signals =
    causeKind === "unknown"
      ? rawSignals
      : whyBullets(
          {
            causeKind,
            app: appCanExplain ? appPressure : undefined,
            ownApp,
            firstImpactAt,
            renderSkipped: renderSkipped.total,
            outputSkipped: outputSkipped.total,
            renderLag,
            maxRenderMs,
            targetDropped: targetDropped.total,
            reconnect,
            bitrateDrop,
            affected: [...affected],
            totalTargets,
            maxCpu,
            maxGpu,
            maxMemoryPct,
            congestionPct: maxCongestion * 100,
          },
          t,
        );

  return {
    tStart,
    tEnd,
    durationSec: Math.max(1, Math.round((tEnd - tStart) / 1000)),
    signals,
    cause,
    causeKind,
    confidence,
    advice,
    targetName: affected.size === 1 ? [...affected][0] : undefined,
    contributingApp,
    affected: [...affected],
    totalTargets,
    confirm,
  };
}

function problemWindows(
  data: SessionData,
  typical: Record<string, number>,
  ctxs: Array<Record<string, TargetCtx>>,
  t: Translate,
): ProblemWindow[] {
  const { samples } = data;
  const flags = samples.map((s, i) =>
    isBad(s, typical, ctxs[i], samples[i - 1]),
  );

  const ranges: [number, number][] = [];
  let start = -1;
  for (let k = 0; k <= samples.length; k++) {
    const bad = k < samples.length && flags[k];
    if (bad && start < 0) start = k;
    if (!bad && start >= 0) {
      ranges.push([start, k - 1]);
      start = -1;
    }
  }
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && r[0] - prev[1] <= 2) prev[1] = r[1];
    else merged.push([...r]);
  }

  const totalTargets = data.meta.platforms.length || 1;
  return merged
    .filter(([a, b]) => {
      // State outages count immediately; soft symptoms require sustained degradation.
      const hard = samples
        .slice(a, b + 1)
        .some((s, i) =>
          s.targets.some(
            (tg) => isProblemState(tg.state) && ctxs[a + i][tg.id]?.everLive,
          ),
        );
      const before = samples[a - 1];
      const windowSamples = samples.slice(a, b + 1);
      const severeFrameLoss =
        counterIncrease(
          windowSamples,
          before,
          (sample) => sample.obs?.renderSkipped,
        ).total >= 30 ||
        counterIncrease(
          windowSamples,
          before,
          (sample) => sample.obs?.outputSkipped,
        ).total >= 30 ||
        targetDroppedIncrease(windowSamples, before).total >= 30;
      return (
        hard ||
        severeFrameLoss ||
        samples[b].t - samples[a].t >= SOFT_WINDOW_MIN_MS
      );
    })
    .map(([a, b]) =>
      buildWindow(
        samples.slice(a, b + 1),
        ctxs.slice(a, b + 1),
        totalTargets,
        typical,
        t,
        samples[a - 1],
      ),
    );
}

function deriveEvents(data: SessionData, t: Translate): ReportEvent[] {
  const { meta, samples } = data;
  const events: ReportEvent[] = [
    { t: meta.startedAt, kind: "start", label: t("analysis.event.start") },
  ];
  const prev: Record<string, string> = {};
  // Emit recovery only after an observed outage, never after initial setup.
  const droppedSince: Record<string, boolean> = {};
  let prevCpuHigh = false;

  for (const s of samples) {
    for (const tg of s.targets) {
      // Initialize from the current state so startup is not mistaken for a transition.
      const was = prev[tg.id] ?? tg.state;
      if (isProblemState(tg.state) && was === "live") {
        droppedSince[tg.id] = true;
        events.push({
          t: s.t,
          kind:
            tg.state === "error"
              ? "error"
              : tg.state === "signal-lost"
                ? "signal"
                : "reconnect",
          label: t(
            tg.state === "error"
              ? "analysis.event.error"
              : tg.state === "signal-lost"
                ? "analysis.event.signalLost"
                : "analysis.event.reconnect",
            { target: tg.name },
          ),
        });
      } else if (
        tg.state === "live" &&
        isProblemState(was) &&
        droppedSince[tg.id]
      ) {
        droppedSince[tg.id] = false;
        events.push({
          t: s.t,
          kind: "recover",
          label: t("analysis.event.recover", { target: tg.name }),
        });
      }
      prev[tg.id] = tg.state;
    }
    const cpuHigh = s.cpu != null && s.cpu > CPU_HIGH;
    if (cpuHigh && !prevCpuHigh)
      events.push({
        t: s.t,
        kind: "cpu",
        label: t("analysis.event.cpuHigh", {
          pct: Math.round(s.cpu as number),
        }),
      });
    prevCpuHigh = cpuHigh;
  }

  if (meta.endedAt)
    events.push({
      t: meta.endedAt,
      kind: "end",
      label: t("analysis.event.end"),
    });
  for (const m of data.markers) {
    events.push({
      t: m.t,
      kind: "marker",
      label: t("analysis.event.marker", { label: m.label }),
    });
  }
  events.sort((a, b) => a.t - b.t);
  return events;
}

function aggregates(data: SessionData) {
  const { meta, samples } = data;
  const cpus = samples.map((s) => s.cpu).filter((x): x is number => x != null);
  const gpus = samples.map((s) => s.gpu).filter((x): x is number => x != null);
  const memories = samples
    .map((s) => s.memoryPct)
    .filter((x): x is number => x != null);
  // Stays free of the destination catalog so scripts can run it outside Vite; presentation
  // reads an empty id as the fallback destination.
  const platOf = (id: string): PlatformId =>
    meta.platforms.find((p) => p.id === id)?.platformId ?? "";

  const byId: Record<
    string,
    {
      name: string;
      brs: number[];
      maxDropped: number;
      reconnects: number;
      prev: string;
    }
  > = {};
  for (const s of samples)
    for (const t of s.targets) {
      // Only live-to-problem transitions count as reconnections.
      const e = (byId[t.id] ??= {
        name: t.name,
        brs: [],
        maxDropped: 0,
        reconnects: 0,
        prev: t.state,
      });
      if (t.state === "live") e.brs.push(t.bitrate);
      e.maxDropped = Math.max(e.maxDropped, t.dropped);
      if (isProblemState(t.state) && e.prev === "live") e.reconnects++;
      e.prev = t.state;
    }

  const perTarget = Object.entries(byId).map(([id, e]) => ({
    id,
    name: e.name,
    platformId: platOf(id),
    avgBitrate: e.brs.length
      ? Math.round(e.brs.reduce((a, b) => a + b, 0) / e.brs.length)
      : 0,
    minBitrate: e.brs.length ? minOf(e.brs) : 0,
    maxDropped: e.maxDropped,
    reconnects: e.reconnects,
  }));

  const avg = (a: number[]) =>
    a.length
      ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10
      : null;
  return {
    avgCpu: avg(cpus),
    maxCpu: cpus.length ? maxOf(cpus) : null,
    avgGpu: avg(gpus),
    maxGpu: gpus.length ? maxOf(gpus) : null,
    avgMemory: avg(memories),
    maxMemory: memories.length ? maxOf(memories) : null,
    perTarget,
  };
}

function buildVerdict(
  windows: ProblemWindow[],
  t: Translate,
): ReportAnalysis["verdict"] & Pick<ReportAnalysis, "historyTitle"> {
  const heading = (historyTitle: keyof typeof historyTitles) => ({
    historyTitle,
    title: t(historyTitles[historyTitle]),
  });
  if (!windows.length)
    return {
      tone: "ok",
      ...heading("clean"),
      detail: t("analysis.verdict.clean.detail"),
    };
  const count = (k: ProblemWindow["causeKind"]) =>
    windows.filter((w) => w.causeKind === k).length;
  const appWindows = windows.filter((window) => window.causeKind === "app");
  const apps = new Map<
    string,
    { name: string; count: number; totalSec: number; firstAt: number }
  >();
  for (const window of appWindows) {
    const name = window.contributingApp ?? window.cause;
    const current = apps.get(name);
    if (current) {
      current.count += 1;
      current.totalSec += window.durationSec;
    } else {
      apps.set(name, {
        name,
        count: 1,
        totalSec: window.durationSec,
        firstAt: window.tStart,
      });
    }
  }
  const dominantApp = [...apps.values()].sort(
    (left, right) =>
      right.totalSec - left.totalSec ||
      right.count - left.count ||
      left.firstAt - right.firstAt,
  )[0];
  const enc = count("encoding");
  const render = count("render");
  const local = count("local");
  const net = count("network");
  const plat = count("platform");
  const sig = count("signal");
  const totalBadSec = windows.reduce((a, w) => a + w.durationSec, 0);
  const brief = sig === 0 && totalBadSec <= 30;
  const durationFor = (kind: ProblemWindow["causeKind"]) =>
    windows
      .filter((window) => window.causeKind === kind)
      .reduce((total, window) => total + window.durationSec, 0);
  const briefNoteFor = (durationSec: number) =>
    brief ? t("analysis.verdict.brief", { sec: durationSec }) : "";
  const stretch = (n: number) =>
    t(`analysis.verdict.stretch.${pluralSuffix(n)}` as MessageKey);
  const patch = (n: number) =>
    t(`analysis.verdict.patch.${pluralSuffix(n)}` as MessageKey);
  if (sig)
    return {
      tone: "bad",
      ...heading("signal"),
      detail: t("analysis.verdict.signal.detail", {
        n: sig,
        stretch: stretch(sig),
      }),
    };
  if (dominantApp) {
    return {
      tone: brief ? "warn" : "bad",
      title: t("analysis.verdict.app.title", { app: dominantApp.name }),
      detail: t("analysis.verdict.app.detail", {
        n: dominantApp.count,
        app: dominantApp.name,
        stretch: stretch(dominantApp.count),
        brief: briefNoteFor(dominantApp.totalSec),
      }),
    };
  }
  if (enc)
    return {
      tone: brief ? "warn" : "bad",
      ...heading(brief ? "encodingBrief" : "encoding"),
      detail: t("analysis.verdict.encoding.detail", {
        n: enc,
        stretch: stretch(enc),
        brief: briefNoteFor(durationFor("encoding")),
      }),
    };
  if (render)
    return {
      tone: "warn",
      ...heading("render"),
      detail: t("analysis.verdict.render.detail", {
        n: render,
        stretch: stretch(render),
        brief: briefNoteFor(durationFor("render")),
      }),
    };
  if (local)
    return {
      tone: brief ? "warn" : "bad",
      ...heading("local"),
      detail: t("analysis.verdict.local.detail", {
        n: local,
        stretch: stretch(local),
        brief: briefNoteFor(durationFor("local")),
      }),
    };
  if (net)
    return {
      tone: brief ? "warn" : "bad",
      ...heading(brief ? "networkBrief" : "network"),
      detail: t("analysis.verdict.network.detail", {
        n: net,
        stretch: stretch(net),
        brief: briefNoteFor(durationFor("network")),
      }),
    };
  if (plat)
    return {
      tone: "warn",
      ...heading("platform"),
      detail: t("analysis.verdict.platform.detail", {
        n: plat,
        stretch: stretch(plat),
        brief: briefNoteFor(durationFor("platform")),
      }),
    };
  return {
    tone: "warn",
    title: t("analysis.verdict.windows.title", {
      n: windows.length,
      patch: patch(windows.length),
    }),
    detail: t("analysis.verdict.windows.detail"),
  };
}

function viewerStats(d: SessionData): ViewerStats {
  const totals = d.viewerSamples
    .map((v) => v.total)
    .filter((total): total is number => total !== null);
  if (!totals.length)
    return { peak: 0, avg: 0, start: 0, end: 0, hasData: false };
  return {
    peak: maxOf(totals),
    avg: Math.round(totals.reduce((a, b) => a + b, 0) / totals.length),
    start: totals[0],
    end: totals[totals.length - 1],
    hasData: true,
  };
}

export const channelKey = (platform: string, source: string) =>
  `${platform}:${source}`;

const isChatPlatform = (p: string): p is ChatPlatform =>
  (CHAT_PLATFORMS as readonly string[]).includes(p);

interface ChannelAcc {
  platform: ChatPlatform;
  source: string;
  viewerSum: number;
  viewerPeak: number;
  viewerLast: number;
  viewerSeen: boolean;
  viewerCount: number;
  /** The source reports its audience status, so a gap is not a measured zero. */
  reportsAudience: boolean;
  audience?: ChannelStats["audience"];
  audienceAt: number;
  chat: number;
  /** At least two follower samples are required for a measured gain; one sample only establishes the total. */
  followFirst: number | null;
  followLast: number | null;
  followCount: number;
  alerts: {
    total: number;
    subs: number;
    bits: number;
    raids: number;
    follows: number;
  };
}

function newAcc(platform: ChatPlatform, source: string): ChannelAcc {
  return {
    platform,
    source,
    viewerSum: 0,
    viewerPeak: 0,
    viewerLast: 0,
    viewerSeen: false,
    viewerCount: 0,
    reportsAudience: false,
    audienceAt: -Infinity,
    chat: 0,
    followFirst: null,
    followLast: null,
    followCount: 0,
    alerts: { total: 0, subs: 0, bits: 0, raids: 0, follows: 0 },
  };
}

function channelBreakdown(d: SessionData): ChannelBreakdown {
  const acc = new Map<string, ChannelAcc>();
  const get = (platform: ChatPlatform, source: string) => {
    const k = channelKey(platform, source);
    let c = acc.get(k);
    if (!c) acc.set(k, (c = newAcc(platform, source)));
    return c;
  };

  for (const v of d.viewerSamples)
    for (const it of v.items) {
      const c = get(it.platform, it.source);
      if (reportsAudience(it)) c.reportsAudience = true;
      if (
        (it.audienceStatus !== undefined ||
          it.audienceOrigin !== undefined ||
          it.title !== undefined ||
          it.startedAt !== undefined) &&
        v.t >= c.audienceAt
      ) {
        c.audience = {
          status: it.audienceStatus,
          origin: it.audienceOrigin,
          ...(it.embeddedViewers !== undefined
            ? { embeddedViewers: it.embeddedViewers }
            : {}),
          title: it.title,
          startedAt: it.startedAt,
          live: it.live,
        };
        c.audienceAt = v.t;
      }
      if (it.viewers == null) continue;
      c.viewerSum += it.viewers;
      c.viewerPeak = Math.max(c.viewerPeak, it.viewers);
      c.viewerLast = it.viewers;
      c.viewerSeen = true;
      c.viewerCount++;
    }
  const vN = d.viewerSamples.length;

  for (const f of d.followerSamples)
    for (const it of f.items) {
      const c = get(it.platform, it.source);
      if (!Number.isFinite(it.total)) continue;
      if (c.followFirst == null) c.followFirst = it.total;
      c.followLast = it.total;
      c.followCount++;
    }

  let hasChatByChannel = false;
  for (const s of d.samples) {
    if (!s.chatBy) continue;
    hasChatByChannel = true;
    for (const [k, n] of Object.entries(s.chatBy)) {
      // Split only at the first separator; source labels may contain colons.
      const i = k.indexOf(":");
      if (i <= 0) continue;
      const platform = k.slice(0, i);
      if (!isChatPlatform(platform)) continue;
      get(platform, k.slice(i + 1)).chat += n;
    }
  }

  // Resolve channels before alerts so legacy attribution can detect ambiguity.
  const perPlatform = new Map<string, string[]>();
  for (const c of acc.values()) {
    const list = perPlatform.get(c.platform) ?? [];
    list.push(c.source);
    perPlatform.set(c.platform, list);
  }
  let unattributedAlerts = 0;
  for (const e of d.alertEvents) {
    // Aggregator alerts do not identify an originating channel.
    if (!isChatPlatform(e.platform)) {
      unattributedAlerts++;
      continue;
    }
    let source = e.source;
    if (source == null) {
      // Legacy alerts without a source can be assigned only when the platform has one channel.
      const known = perPlatform.get(e.platform) ?? [];
      if (known.length !== 1) {
        unattributedAlerts++;
        continue;
      }
      source = known[0];
    }
    const a = get(e.platform, source).alerts;
    a.total++;
    if (SUB_KINDS.includes(e.kind)) a.subs++;
    if (e.kind === "bits") a.bits += e.amount ?? 0;
    if (e.kind === "raid") a.raids++;
    if (e.kind === "follow") a.follows++;
  }

  const totalViewerSum = [...acc.values()].reduce((a, c) => a + c.viewerSum, 0);
  const durMin = minutesOn(d);

  const channels: ChannelStats[] = [...acc.entries()].map(([key, c]) => ({
    key,
    platform: c.platform,
    source: c.source,
    ...(c.audience ? { audience: c.audience } : {}),
    viewers: {
      peak: c.viewerPeak,
      // Preserve legacy denominators; gaps in a reported audience are not measured zeroes.
      avg: c.reportsAudience
        ? c.viewerCount
          ? Math.round(c.viewerSum / c.viewerCount)
          : 0
        : vN
          ? Math.round(c.viewerSum / vN)
          : 0,
      last: c.viewerLast,
      hasData: c.viewerSeen,
    },
    sharePct:
      totalViewerSum && (!c.reportsAudience || c.viewerSeen)
        ? Math.round((c.viewerSum / totalViewerSum) * 1000) / 10
        : null,
    chat: {
      total: c.chat,
      perMin: Math.round(c.chat / durMin),
      hasData: hasChatByChannel,
    },
    followers: channelFollowers(c),
    alerts: { ...c.alerts, hasData: c.alerts.total > 0 },
  }));

  channels.sort(
    (a, b) =>
      b.viewers.avg - a.viewers.avg ||
      b.chat.total - a.chat.total ||
      a.source.localeCompare(b.source, "pt-BR"),
  );
  return {
    channels,
    hasChatByChannel,
    unattributedAlerts,
    ...followersRollup(channels, d.alertEvents),
  };
}

function channelFollowers(c: ChannelAcc): ChannelStats["followers"] {
  // A single follower sample cannot establish a delta.
  if (c.followCount >= 2 && c.followFirst != null && c.followLast != null)
    return {
      gained: c.followLast - c.followFirst,
      total: c.followLast,
      from: "counter",
      hasData: true,
    };
  if (c.alerts.follows > 0)
    return {
      gained: c.alerts.follows,
      total: c.followLast,
      from: "alerts",
      hasData: true,
    };
  return { gained: 0, total: c.followLast, from: null, hasData: false };
}

/** When a platform counter measures followers, discard unattributed aggregator follows to prevent double counting. */
function followersRollup(
  channels: ChannelStats[],
  alerts: SessionAlertEvent[],
): Pick<ChannelBreakdown, "followersGained" | "followersNet"> {
  const withData = channels.filter((c) => c.followers.hasData);
  const net = withData.some((c) => c.followers.from === "counter");
  const orphanFollows = net
    ? 0
    : alerts.filter((e) => e.kind === "follow" && !isChatPlatform(e.platform))
        .length;
  if (!withData.length && !orphanFollows)
    return { followersGained: null, followersNet: false };
  return {
    followersGained:
      withData.reduce((s, c) => s + c.followers.gained, 0) + orphanFollows,
    followersNet: net,
  };
}

function chatStats(d: SessionData): ChatStats {
  const total = d.samples.reduce((a, s) => a + (s.chat ?? 0), 0);
  if (total === 0)
    return { total: 0, peakPerMin: 0, avgPerMin: 0, hasData: false };
  const rate = chatRateSeries(d).filter((x): x is number => x != null);
  const durMin = minutesOn(d);
  return {
    total,
    peakPerMin: rate.length ? maxOf(rate) : 0,
    avgPerMin: Math.round(total / durMin),
    hasData: true,
  };
}

function alertStats(d: SessionData): AlertStats {
  const a = d.alertEvents;
  const byKind: Record<string, number> = {};
  let bits = 0;
  let raids = 0;
  let raidViewers = 0;
  let topRaid: { user: string; amount: number } | undefined;
  for (const e of a) {
    byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
    if (e.kind === "bits") bits += e.amount ?? 0;
    if (e.kind === "raid") {
      raids++;
      raidViewers += e.amount ?? 0;
      if (!topRaid || (e.amount ?? 0) > topRaid.amount)
        topRaid = { user: e.user, amount: e.amount ?? 0 };
    }
  }
  const subs = SUB_KINDS.reduce((sum, kind) => sum + (byKind[kind] ?? 0), 0);
  return {
    total: a.length,
    byKind,
    subs,
    bits,
    raids,
    raidViewers,
    topRaid,
    hasData: a.length > 0,
  };
}

export function clipEligibility(data: SessionData) {
  const times = timeAxis(data);
  const arrivals = data.alertEvents.filter(
    (e) => e.kind === "raid" || e.kind === "subgift",
  );
  const recorded = data.recordings.filter((r) => r.endT > r.t);
  return (peak: ClipSignal) => {
    const epoch = peak.t + data.offsetMs;
    if (
      recorded.length &&
      !recorded.some((r) => epoch >= r.t && epoch < r.endT)
    )
      return false;
    const index = sampleIndexAt(times, peak.t);
    const sample = index == null ? undefined : data.samples[index];
    if (
      sample &&
      Math.abs(sample.t - peak.t) <= 2000 &&
      sample.targets.length &&
      sample.targets.every((target) => target.state !== "live")
    )
      return false;
    // A raid can bring a wave of emotes. Explicit requests are still meaningful.
    return (
      peak.kind === "requests" ||
      !arrivals.some((e) => e.t <= peak.t && peak.t - e.t <= 30_000)
    );
  };
}

export function reportHighlights(
  d: SessionData,
  t: Translate,
  signals: readonly ClipSignal[] = activityPeaks(d.samples, clipEligibility(d)),
): Highlight[] {
  const out: Highlight[] = [];
  for (const signal of signals) {
    out.push({
      t: signal.t,
      kind: "chat",
      reason: t(`analysis.highlight.${signal.kind}`, { count: signal.count }),
      score: signal.score,
    });
  }
  for (const e of d.alertEvents) {
    const amt = e.amount ?? 0;
    if (e.kind === "raid" && amt >= 8)
      out.push({
        t: e.t,
        kind: "raid",
        reason: t("analysis.highlight.raid", {
          user: e.user,
          n: Math.round(amt),
        }),
        score: 1000 + amt,
      });
    else if (e.kind === "subgift" && amt >= 5)
      out.push({
        t: e.t,
        kind: "alert",
        reason: t("analysis.highlight.subgift", {
          user: e.user,
          n: Math.round(amt),
        }),
        score: 500 + amt,
      });
    else if (e.kind === "superchat" && amt >= 20)
      out.push({
        t: e.t,
        kind: "alert",
        reason: t("analysis.highlight.superchat", { user: e.user }),
        score: 400 + amt,
      });
    else if (e.kind === "bits" && amt >= 500)
      out.push({
        t: e.t,
        kind: "alert",
        reason: t("analysis.highlight.bits", {
          user: e.user,
          n: Math.round(amt),
        }),
        score: 300 + amt,
      });
  }
  const vs = d.viewerSamples;
  for (let i = 1; i < vs.length; i++) {
    const current = vs[i].total;
    const previous = vs[i - 1].total;
    if (current === null || previous === null) continue;
    const delta = current - previous;
    if (delta >= 15 && delta >= previous * 0.2)
      out.push({
        t: vs[i].t,
        kind: "viewers",
        reason: t("analysis.highlight.viewerJump", { delta }),
        score: 150 + delta,
      });
  }
  out.sort(
    (a, b) =>
      Number(b.kind === "chat") - Number(a.kind === "chat") ||
      b.score - a.score,
  );
  const kept: Highlight[] = [];
  for (const h of out) {
    if (
      !kept.some(
        (k) =>
          (k.kind === "chat") === (h.kind === "chat") &&
          Math.abs(k.t - h.t) < 40_000,
      )
    )
      kept.push(h);
    if (kept.length === 10) break;
  }
  return kept.sort((a, b) => a.t - b.t);
}

export function analyzeSummary(data: SessionData, t: Translate) {
  const ctxs = targetCtxs(data.samples);
  const windows = problemWindows(
    data,
    typicalBitrates(data.samples, ctxs),
    ctxs,
    t,
  );
  const { historyTitle, ...verdict } = buildVerdict(windows, t);
  return {
    windows,
    verdict,
    historyTitle,
    viewers: viewerStats(data),
    chat: chatStats(data),
  };
}

export function analyzeHistoryRow(data: SessionData, t: Translate) {
  return {
    ...analyzeSummary(data, t),
    alerts: alertStats(data),
    byChannel: channelBreakdown(data),
  };
}

export function analyze(
  data: SessionData,
  t: Translate,
  signals?: readonly ClipSignal[],
): ReportAnalysis {
  return {
    ...analyzeHistoryRow(data, t),
    events: deriveEvents(data, t),
    ...aggregates(data),
    highlights: reportHighlights(data, t, signals),
  };
}

/** Markers change the timeline, not resource diagnostics. */
export function withReportMarkers(
  analysis: ReportAnalysis,
  markers: readonly SessionMarker[],
  t: Translate,
): ReportAnalysis {
  const events = analysis.events.filter((event) => event.kind !== "marker");
  for (const marker of markers)
    events.push({
      t: marker.t,
      kind: "marker",
      label: t("analysis.event.marker", { label: marker.label }),
    });
  events.sort((a, b) => a.t - b.t);
  return { ...analysis, events };
}

function peakViewersByPlatform(
  data: SessionData,
  peak: number,
): Record<string, number> | undefined {
  for (const sample of data.viewerSamples) {
    if (sample.total !== peak) continue;
    const byPlatform: Record<string, number> = {};
    for (const item of sample.items) {
      if (item.viewers == null) continue;
      byPlatform[item.platform] =
        (byPlatform[item.platform] ?? 0) + item.viewers;
    }
    if (Object.keys(byPlatform).length > 0) return byPlatform;
  }
  return undefined;
}

function summaryFollowers(data: SessionData): number | null {
  const follows = data.alertEvents.filter((e) => e.kind === "follow");
  if (!data.followerSamples.length && !follows.length) return null;
  // Only legacy follows need viewers and chat to infer a unique channel.
  if (follows.some((e) => e.source == null && isChatPlatform(e.platform)))
    return channelBreakdown(data).followersGained;
  return channelBreakdown({
    ...data,
    samples: [],
    viewerSamples: [],
    alertEvents: follows,
  }).followersGained;
}

export function summarize(
  data: SessionData,
  a: Pick<
    ReportAnalysis,
    "windows" | "verdict" | "viewers" | "chat" | "historyTitle"
  > &
    Partial<Pick<ReportAnalysis, "alerts" | "byChannel">>,
): SessionSummary {
  const peakByPlatform = a.viewers.hasData
    ? peakViewersByPlatform(data, a.viewers.peak)
    : undefined;
  const summary: SessionSummary = {
    hasData: data.samples.length > 1 || a.viewers.hasData,
    ...summaryMetrics(a),
    verdictTone: a.verdict.tone,
    markersCount: data.markers.length,
    ...(peakByPlatform ? { peakByPlatform } : {}),
  };
  if (data.meta.endedAt != null && a.historyTitle) {
    summary.history = {
      ...historyTotals(
        a.alerts ?? alertStats(data),
        a.byChannel ? a.byChannel.followersGained : summaryFollowers(data),
      ),
      durationSec: data.meta.durationSec,
      verdict: a.historyTitle,
    };
  }
  return summary;
}
