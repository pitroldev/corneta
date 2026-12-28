import type { ChatMessage } from "./types";
import {
  isMember,
  questionOf,
  questionWindow,
  spokenText,
  type PlatformFilter,
  type Question,
} from "./chatQuestions";

export type SpeechProblem = "device" | "voice" | "playback" | "full" | null;
export interface ListeningState {
  enabled: boolean;
  auto: boolean;
  members: boolean;
  volume: number;
  phase: "idle" | "loading" | "playing" | "paused";
  current: Question | null;
  queued: number;
  problem: SpeechProblem;
  sink: string;
}

export const initialListening: ListeningState = {
  enabled: false,
  auto: false,
  members: false,
  volume: 0.65,
  phase: "idle",
  current: null,
  queued: 0,
  problem: null,
  sink: "",
};

interface Dependencies {
  changed: (state: ListeningState) => void;
  read: (text: string) => Promise<ArrayBuffer>;
  create: () => HTMLAudioElement;
}

export class QuestionPlayer {
  state = { ...initialListening };
  private audio: HTMLAudioElement | null = null;
  private routed: Promise<void> = Promise.resolve();
  private url: string | null = null;
  private pending: Question[] = [];
  // A manual choice may come from a second window with a different platform filter.
  private manual = new WeakSet<Question>();
  private serial = 0;
  private seen = new Set<string>();
  private recently = new Map<string, number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private filter: PlatformFilter = null;
  private update(patch: Partial<ListeningState>) {
    this.state = { ...this.state, ...patch, queued: this.pending.length };
    this.deps.changed(this.state);
  }
  private readonly deps: Dependencies;
  constructor(deps: Dependencies) {
    this.deps = deps;
  }
  private resetAudio() {
    this.serial++;
    clearTimeout(this.timer);
    if (this.audio) {
      this.audio.onended = this.audio.onerror = null;
      this.audio.pause();
      this.audio.removeAttribute("src");
      this.audio.load();
    }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }
  stop(problem: SpeechProblem = null) {
    this.resetAudio();
    this.audio = null;
    this.pending = [];
    this.recently.clear();
    this.seen.clear();
    this.update({
      enabled: false,
      auto: false,
      current: null,
      phase: "idle",
      sink: "",
      problem,
    });
  }
  enable(sink: string) {
    this.stop();
    const audio = this.deps.create();
    this.audio = audio;
    // WebKit accepts an output only while the page answers a click, so one element plays every question.
    this.routed = this.route(audio, sink);
    this.update({ enabled: true, sink });
    void this.routed.catch(() => {
      if (this.audio === audio) this.stop("device");
    });
  }
  private async route(audio: HTMLAudioElement, sink: string) {
    if (sink === "default") return;
    if (!audio.setSinkId) throw new Error("Audio routing unavailable");
    await audio.setSinkId(sink);
  }
  volume(volume: number) {
    if (this.audio) this.audio.volume = volume;
    this.update({ volume });
  }
  /** Without a filter, it keeps reading the platforms it already reads. */
  setScope(
    filter: PlatformFilter | undefined,
    members: boolean,
    messages: ChatMessage[],
  ) {
    if (filter !== undefined) this.filter = filter;
    this.update({ members });
    this.sync(messages);
  }
  automatic(auto: boolean, messages: ChatMessage[]) {
    this.seen = new Set(messages.map((m) => m.id));
    if (!auto) this.pending = this.pending.filter((q) => this.manual.has(q));
    this.update({ auto: auto && this.state.enabled });
  }
  private allowed(item: Question) {
    return (
      (this.manual.has(item) ||
        !this.filter ||
        this.filter[item.message.platform]) &&
      (!this.state.members || isMember(item.message))
    );
  }
  sync(
    messages: ChatMessage[],
    removed: ReadonlySet<string> = new Set(),
    now = Date.now(),
  ) {
    if (!this.state.enabled) return;
    const byId = new Map(messages.map((m) => [m.id, m]));
    const valid = (q: Question) => {
      const m = byId.get(q.message.id);
      return (
        !!m &&
        !m.deleted &&
        !removed.has(m.id) &&
        m.text === q.message.text &&
        this.allowed(q)
      );
    };
    this.pending = this.pending.filter(
      (q) => valid(q) && (this.manual.has(q) || now - q.message.ts < 120_000),
    );
    for (const [key, ts] of this.recently)
      if (now - ts > questionWindow) this.recently.delete(key);
    if (this.state.auto) {
      const newcomers = messages.filter(
        (m) =>
          !this.seen.has(m.id) && !removed.has(m.id) && m.ts >= now - 30_000,
      );
      this.seen = new Set(byId.keys());
      for (const m of newcomers) {
        const q = questionOf(m);
        if (
          !q ||
          !this.allowed(q) ||
          this.recently.has(q.key) ||
          this.pending.some((p) => p.key === q.key)
        )
          continue;
        if (this.pending.length >= 8) break;
        this.pending.push(q);
      }
    }
    if (this.state.current && !valid(this.state.current)) this.next();
    else if (!this.state.current && this.pending.length) this.next();
    else if (this.state.queued !== this.pending.length) this.update({});
  }
  enqueue(item: Question) {
    if (!this.state.enabled) return;
    this.manual.add(item);
    if (!this.allowed(item)) return;
    if (
      this.pending.some((p) => p.key === item.key) ||
      this.state.current?.key === item.key
    )
      return;
    if (this.pending.length >= 8) {
      this.update({ problem: "full" });
      return;
    }
    this.pending.push(item);
    if (!this.state.current) this.next();
    else this.update({ problem: null });
  }
  clear() {
    this.pending = [];
    this.next();
  }
  next() {
    this.resetAudio();
    const item = this.pending.shift();
    if (!item) {
      this.update({ current: null, phase: "idle", problem: null });
      return;
    }
    this.recently.set(item.key, Date.now());
    if (this.recently.size > 400)
      this.recently.delete(this.recently.keys().next().value!);
    this.update({ current: item, phase: "loading", problem: null });
    if (this.audio) void this.play(this.audio, item, this.serial);
  }
  private async play(audio: HTMLAudioElement, item: Question, serial: number) {
    let problem: SpeechProblem = "device";
    try {
      this.timer = setTimeout(() => {
        if (serial === this.serial) this.stop(problem);
      }, 15_000);
      await this.routed;
      if (serial !== this.serial) return;
      problem = "voice";
      const wav = await this.deps.read(spokenText(item));
      if (serial !== this.serial) return;
      problem = "playback";
      this.url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      audio.src = this.url;
      audio.volume = this.state.volume;
      audio.onended = () => {
        if (this.serial === serial) this.next();
      };
      audio.onerror = () => {
        if (this.serial === serial) this.stop("playback");
      };
      await this.start(audio, serial);
      if (serial === this.serial) {
        clearTimeout(this.timer);
        this.update({ phase: "playing" });
      }
    } catch {
      if (serial === this.serial) this.stop(problem);
    }
  }
  /** WebKit gives up on a sound that is still starting when its window goes out of sight. */
  private start(audio: HTMLAudioElement, serial: number) {
    return audio.play().catch((error: Error) => {
      if (serial !== this.serial || error.name !== "AbortError") throw error;
      return audio.play();
    });
  }
  toggle() {
    const audio = this.audio,
      serial = this.serial;
    if (!audio) return;
    if (this.state.phase === "playing") {
      audio.pause();
      this.update({ phase: "paused" });
    } else if (this.state.phase === "paused") {
      void this.start(audio, serial).then(
        () => {
          if (this.serial === serial) this.update({ phase: "playing" });
        },
        () => {
          if (this.serial === serial) this.stop("playback");
        },
      );
    }
  }
}
