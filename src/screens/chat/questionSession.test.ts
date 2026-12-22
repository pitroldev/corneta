import { afterEach, expect, it, vi } from "vitest";
import type { ChatMessage } from "../../lib/types";

const { read, play, listening } = vi.hoisted(() => ({
  read: vi.fn(async () => new ArrayBuffer(44)),
  play: vi.fn(async () => {}),
  listening: vi.fn(async (_on: boolean) => {}),
}));
vi.mock("../../lib/api", () => ({
  api: { readQuestion: read, setQuestionListening: listening },
}));
vi.mock("../../lib/store", () => ({ useStore: { subscribe: () => () => {} } }));

async function open(surface: "main" | "chat") {
  vi.resetModules();
  const session = await import("./questionSession");
  const { useChatStore } = await import("../../lib/store/chat");
  const close = session.bindQuestionSession(surface);
  cleanup.add(close);
  return {
    act: session.act,
    state: session.useQuestions.getState,
    messages: (chatMessages: ChatMessage[]) =>
      useChatStore.setState({ chatMessages }),
    close: () => {
      close();
      cleanup.delete(close);
    },
  };
}

const cleanup = new Set<() => void>();
afterEach(() => {
  for (const close of cleanup) close();
  cleanup.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function example(id: string, text = "Cadê a lua?"): ChatMessage {
  return {
    id,
    text,
    author: id,
    platform: "youtube",
    source: "broadcast",
    ts: Date.now(),
    fragments: [{ kind: "text", text }],
    badges: [],
  };
}

it("shares answers, undo and split groups across open and reopened windows", async () => {
  vi.stubGlobal("window", new EventTarget());
  const main = await open("main");
  const rows = [example("a"), example("b")];
  main.messages(rows);
  main.act({ type: "separate", id: "b" });
  const chat = await open("chat");
  await vi.waitFor(() => expect(chat.state().separated.has("b")).toBe(true));
  chat.act({ type: "dismiss", ids: ["a"] });
  await vi.waitFor(() => expect(main.state().removed.has("a")).toBe(true));
  chat.close();
  const again = await open("chat");
  await vi.waitFor(() => expect(again.state().undo).toEqual(["a"]));
  again.act({ type: "restore" });
  await vi.waitFor(() => expect(main.state().removed.size).toBe(0));
  main.messages([]);
  await vi.waitFor(() => expect(again.state().separated.size).toBe(0));
});

it("uses one native player when the popout starts, pauses or stops automatic reading", async () => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal(
    "Audio",
    class {
      play = play;
      pause = vi.fn();
      load = vi.fn();
      removeAttribute = vi.fn();
    },
  );
  const main = await open("main");
  expect(listening.mock.calls).toEqual([[false]]);
  const chat = await open("chat");
  chat.act({
    type: "enable",
    sink: "default",
    locale: "pt-BR",
    auto: true,
    filter: null,
  });
  await vi.waitFor(() => expect(chat.state().listening.auto).toBe(true));
  // The main window may be in the tray, where a page cannot start its first sound on its own.
  expect(listening.mock.calls).toEqual([[false], [true]]);
  const rows = [
    example("a"),
    example("b"),
    example("c", "Falta quanto tempo?"),
  ];
  chat.messages(rows);
  main.messages(rows);
  await vi.waitFor(() => expect(chat.state().listening.phase).toBe("playing"));
  expect(chat.state().listening.queued).toBe(1);
  expect(read).toHaveBeenCalledTimes(1);
  expect(play).toHaveBeenCalledTimes(1);
  chat.act({ type: "toggle" });
  await vi.waitFor(() => expect(main.state().listening.phase).toBe("paused"));
  main.act({ type: "dismiss", ids: ["a", "b"] });
  await vi.waitFor(() =>
    expect(chat.state().listening.current?.message.id).toBe("c"),
  );
  chat.act({ type: "stop" });
  await vi.waitFor(() => expect(main.state().listening.enabled).toBe(false));
  expect(listening.mock.calls).toEqual([[false], [true], [false]]);
  expect(read).toHaveBeenCalledTimes(2);
});
