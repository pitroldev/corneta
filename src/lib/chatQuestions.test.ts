import { expect, it, vi } from "vitest";
import {
  groupQuestions,
  questionKey,
  questionOf,
  questionWindow,
  isMember,
} from "./chatQuestions";
import type { ChatMessage } from "./types";
import { QuestionPlayer } from "./questionPlayer";

const make = (
  id: string,
  text = "Cadê a lua?",
  extra: Partial<ChatMessage> = {},
): ChatMessage => ({
  id,
  text,
  author: id,
  fragments: [{ kind: "text", text }],
  badges: [],
  ts: Date.now(),
  platform: "youtube",
  source: "broadcast",
  ...extra,
});
const group = (
  list: ChatMessage[],
  hidden: string[] = [],
  split: string[] = [],
) => groupQuestions(list, Date.now(), null, new Set(hidden), new Set(split));

it("groups punctuation, accents and equivalent wording but preserves meaningful differences", () => {
  expect(questionKey("Cadê a lua??")).toBe(questionKey("cade a lua ?"));
  expect(questionKey("Falta quanto tempo?")).toBe(
    questionKey("Quanto tempo falta??"),
  );
  expect(questionKey("Que horas começa a live?")).toBe(
    questionKey("Quando começa a live?"),
  );
  expect(questionKey("Quando começa a live?")).not.toBe(
    questionKey("Quando termina a live?"),
  );
  expect(questionKey("Você vai jogar?")).not.toBe(
    questionKey("Você não vai jogar?"),
  );
});
it("groups the Spanish wordings of a question too", () => {
  const same = (a: string, b: string) =>
    expect(questionKey(a)).toBe(questionKey(b));
  same("¿Cuándo empieza el directo?", "a que hora empieza el stream??");
  same("¿Cuál es tu config?", "cual es la configuración?");
  same("¿Cuánto falta?", "cuanto falta");
  same("¿Qué juego es?", "q juego es?");
  expect(questionKey("¿Cuándo empieza?")).not.toBe(
    questionKey("¿Cuándo termina?"),
  );
  expect(questionKey("Quem tá lá?")).not.toBe(questionKey("Quem tá?"));
});
it("counts messages separately from authors and honors split and moderation", () => {
  const list = [
    make("1"),
    make("2", "cadê a lua??", { author: "1" }),
    make("3"),
    make("4", undefined, { deleted: true }),
    make("5", undefined, { ts: 1 }),
  ];
  const [first] = group(list);
  expect(first.items).toHaveLength(3);
  expect(first.authors.size).toBe(2);
  expect(group(list, ["1"], ["3"])).toHaveLength(2);
  expect(group(list, ["1", "3"])[0].items).toHaveLength(1);
  expect(
    isMember(
      make("6", undefined, { badges: [{ kind: "subscriber", label: "SUB" }] }),
    ),
  ).toBe(true);
});
it("reuses retained questions while honoring replacements, moderation and expiry", () => {
  const first = make("a");
  const other = make("b", "Nice round");
  const [original] = group([first, other]);
  const replacement = make("b", "When is the next round?");
  const updated = group([first, replacement]);
  expect(updated).toHaveLength(2);
  expect(updated.flatMap((g) => g.items)).toContain(original.items[0]);
  expect(questionOf(first)).not.toBe(original.items[0]);
  expect(group([{ ...first, deleted: true }, other])).toEqual([]);
  const later = first.ts + questionWindow + 1;
  expect(groupQuestions([first], later, null, new Set(), new Set())).toEqual(
    [],
  );
});
it("does not read deleted, outgoing, system, link-only or oversized messages", () => {
  for (const m of [
    make("a", "not a question"),
    make("b", "https://example.org/?q=1"),
    make("c", undefined, { own: true }),
    make("d", undefined, { system: true }),
    make("e", undefined, { deleted: true }),
    make("f", "x".repeat(250) + "?"),
    make("g", "@hello?"),
  ])
    expect(questionOf(m)).toBeNull();
});

function harness() {
  const read = vi.fn(async (_text: string) => new ArrayBuffer(44));
  const audio = {
    play: vi.fn(async () => {}),
    pause: vi.fn(),
    load: vi.fn(),
    removeAttribute: vi.fn(),
    setSinkId: vi.fn(async (_output: string) => {}),
    onended: null as null | (() => void),
  };
  const create = vi.fn(() => audio as unknown as HTMLAudioElement);
  const player = new QuestionPlayer({ changed: () => {}, read, create });
  return { player, read, audio, create };
}
it("starts with new questions only, deduplicates and respects pause, end and device choice", async () => {
  const { player, read, audio } = harness();
  const history = make("past", "Como você está?");
  player.enable("monitor");
  player.automatic(true, [history]);
  player.sync([
    history,
    make("a"),
    make("b"),
    make("c", "Falta quanto tempo?"),
  ]);
  await vi.waitFor(() => expect(player.state.phase).toBe("playing"));
  expect(audio.setSinkId).toHaveBeenCalledWith("monitor");
  expect(read).toHaveBeenCalledWith("Cadê a lua?");
  expect(read).toHaveBeenCalledTimes(1);
  expect(player.state.queued).toBe(1);
  player.toggle();
  expect(player.state.phase).toBe("paused");
  player.toggle();
  await vi.waitFor(() => expect(player.state.phase).toBe("playing"));
  audio.onended!();
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  player.sync([make("later")]);
  expect(player.state.current).toBeNull();
  player.stop();
});
it("cancels pending speech after moderation without leaking late audio", async () => {
  const { player, audio, read } = harness();
  let done!: (data: ArrayBuffer) => void;
  read.mockReturnValueOnce(
    new Promise((resolve) => {
      done = resolve;
    }),
  );
  player.enable("default");
  player.enqueue(questionOf(make("a"))!);
  player.sync([make("a", undefined, { deleted: true })]);
  done(new ArrayBuffer(44));
  await Promise.resolve();
  expect(audio.play).not.toHaveBeenCalled();
  expect(player.state.phase).toBe("idle");
  player.stop();
});
it("chooses the output inside the click and keeps it for every question", async () => {
  const { player, read, audio, create } = harness();
  player.enable("monitor");
  expect(audio.setSinkId.mock.calls).toEqual([["monitor"]]);
  player.enqueue(questionOf(make("a"))!);
  player.enqueue(questionOf(make("b", "Falta quanto tempo?"))!);
  for (const reads of [1, 2]) {
    await vi.waitFor(() => expect(player.state.phase).toBe("playing"));
    expect(read).toHaveBeenCalledTimes(reads);
    audio.onended!();
  }
  expect(player.state.phase).toBe("idle");
  expect(create).toHaveBeenCalledTimes(1);
  expect(audio.setSinkId).toHaveBeenCalledTimes(1);
  player.stop();
});
it("starts a sound again after its window went out of sight, but not after other failures", async () => {
  const problems = [
    ["AbortError", 2, null],
    ["NotSupportedError", 1, "playback"],
  ] as const;
  for (const [name, plays, problem] of problems) {
    const { player, audio } = harness();
    audio.play.mockRejectedValueOnce(new DOMException("Refused", name));
    player.enable("default");
    player.enqueue(questionOf(make("a"))!);
    await vi.waitFor(() => expect(player.state.phase).not.toBe("loading"));
    expect(audio.play).toHaveBeenCalledTimes(plays);
    expect(player.state).toMatchObject({ enabled: !problem, problem });
    player.stop();
  }
});
it("does not start a sound again after it was skipped", async () => {
  const { player, audio } = harness();
  let refuse!: (error: Error) => void;
  audio.play.mockReturnValueOnce(
    new Promise((_resolve, reject) => {
      refuse = reject;
    }),
  );
  player.enable("default");
  player.enqueue(questionOf(make("a"))!);
  await vi.waitFor(() => expect(audio.play).toHaveBeenCalledOnce());
  player.next();
  refuse(new DOMException("Refused", "AbortError"));
  await new Promise((resolve) => setTimeout(resolve));
  expect(audio.play).toHaveBeenCalledOnce();
  expect(player.state).toMatchObject({ enabled: true, phase: "idle" });
  player.stop();
});
it("never falls back to speakers if the requested output fails", async () => {
  for (const questions of [[], [make("a")]]) {
    const { player, audio, read } = harness();
    audio.setSinkId.mockRejectedValueOnce(new Error("Disconnected"));
    player.enable("monitor");
    for (const question of questions) player.enqueue(questionOf(question)!);
    await vi.waitFor(() => expect(player.state.problem).toBe("device"));
    expect(player.state.enabled).toBe(false);
    expect(read).not.toHaveBeenCalled();
    expect(audio.play).not.toHaveBeenCalled();
  }
});
it("bounds the queue and drops resolved or ineligible questions before playback", () => {
  const { player } = harness();
  player.enable("default");
  player.automatic(true, []);
  const list = Array.from({ length: 30 }, (_, i) =>
    make("m" + i, "Round " + i + "?"),
  );
  player.sync(list);
  expect(player.state.queued).toBeLessThanOrEqual(8);
  player.sync(list, new Set(["m0", "m1"]));
  expect(player.state.current?.message.id).toBe("m2");
  player.setScope(null, true, list);
  expect(player.state.current).toBeNull();
  expect(player.state.queued).toBe(0);
  player.stop();
});

it("keeps an explicit selection from another window without changing the automatic feed", async () => {
  const { player, read, audio } = harness();
  const older = make("old", "Quanto tempo falta?", { ts: Date.now() - 180000 });
  const active = make("active", "Cadê a lua?", { platform: "twitch" });
  const ignored = make("other", "Qual jogo?");
  player.setScope(
    { twitch: true, youtube: false, kick: false, cinefy: false },
    false,
    [],
  );
  player.enable("default");
  player.automatic(true, [older]);
  player.sync([older, active, ignored]);
  player.enqueue(questionOf(older)!);
  player.sync([older, active, ignored]);
  player.automatic(false, [older, active, ignored]);
  expect(player.state.queued).toBe(1);
  await vi.waitFor(() => expect(player.state.phase).toBe("playing"));
  audio.onended!();
  await vi.waitFor(() => expect(read).toHaveBeenLastCalledWith(older.text));
  player.sync([{ ...older, deleted: true }]);
  expect(player.state.current).toBeNull();
  player.stop();
});
