import { afterEach, expect, it, vi } from "vitest";
import type { ChatMessage } from "../../lib/types";

const { read, play, listening, asClick } = vi.hoisted(() => ({
  read: vi.fn(async () => new ArrayBuffer(44)),
  play: vi.fn(async () => {}),
  listening: vi.fn(async (_on: boolean) => {}),
  asClick: vi.fn(async (run: () => void) => run()),
}));
vi.mock("../../lib/api", () => ({
  api: { readQuestion: read, setQuestionListening: listening, asClick },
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

it("keeps the platforms the headphones play when the panel of the big window has no filter", async () => {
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
  const chat = await open("chat");
  const only = (platform: "twitch" | "youtube") =>
    ({ twitch: false, youtube: false, [platform]: true }) as never;
  chat.act({
    type: "enable",
    sink: "default",
    locale: "pt-BR",
    auto: true,
    filter: only("twitch"),
  });
  await vi.waitFor(() => expect(main.state().listening.enabled).toBe(true));
  // What the switches of that panel send.
  main.act({ type: "members", value: true });
  main.act({ type: "members", value: false });
  main.act({ type: "auto", value: false });
  main.act({ type: "auto", value: true });
  main.messages([
    example("a"),
    { ...example("b", "Falta quanto tempo?"), platform: "twitch" },
  ]);
  await vi.waitFor(() =>
    expect(main.state().listening.current?.message.id).toBe("b"),
  );
  expect(main.state().listening.queued).toBe(0);
  // The filter is still the one of the window where it was chosen.
  chat.act({ type: "filter", filter: only("youtube") });
  await vi.waitFor(() => expect(main.state().listening.current).toBeNull());
  main.messages([example("c", "Qual jogo vem depois?")]);
  await vi.waitFor(() =>
    expect(main.state().listening.current?.message.id).toBe("c"),
  );
});

it("reads every platform when it is turned on from a panel without a filter", async () => {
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
  main.act({
    type: "enable",
    sink: "default",
    locale: "pt-BR",
    auto: true,
    filter: { twitch: true, youtube: false } as never,
  });
  main.act({ type: "stop" });
  main.act({ type: "enable", sink: "default", locale: "pt-BR", auto: true });
  main.messages([example("a")]);
  await vi.waitFor(() =>
    expect(main.state().listening.current?.message.id).toBe("a"),
  );
});

it("lets the popout choose the output of the page that plays the questions", async () => {
  vi.stubGlobal("window", new EventTarget());
  const outputs = [{ kind: "audioinput", deviceId: "" }];
  const close = vi.fn();
  const media = Object.assign(new EventTarget(), {
    enumerateDevices: vi.fn(async () => [...outputs]),
    getUserMedia: vi.fn(async () => {
      outputs.push({ kind: "audiooutput", deviceId: "headphones" });
      return { getTracks: () => [{ stop: close }] };
    }),
  });
  vi.stubGlobal("navigator", { mediaDevices: media });
  let clicked = false;
  asClick.mockImplementation(async (run) => {
    clicked = true;
    run();
    clicked = false;
  });
  const routed = vi.fn();
  vi.stubGlobal(
    "Audio",
    class {
      pause = vi.fn();
      load = vi.fn();
      removeAttribute = vi.fn();
      setSinkId = async (sink: string) => routed(sink, clicked);
    },
  );
  const main = await open("main");
  const chat = await open("chat");
  chat.act({ type: "outputs" });
  await vi.waitFor(() =>
    expect(media.enumerateDevices).toHaveBeenCalledTimes(2),
  );
  expect(close).toHaveBeenCalledTimes(1);
  // Once the page lists the outputs, a new device needs no second look through the microphone.
  chat.act({ type: "outputs" });
  await vi.waitFor(() =>
    expect(media.enumerateDevices).toHaveBeenCalledTimes(3),
  );
  expect(media.getUserMedia).toHaveBeenCalledTimes(1);
  chat.act({
    type: "enable",
    sink: "headphones",
    locale: "pt-BR",
    auto: false,
    filter: null,
  });
  await vi.waitFor(() => expect(main.state().listening.enabled).toBe(true));
  expect(routed.mock.calls).toEqual([["headphones", true]]);
});

it("keeps reading while the popout lists the outputs", async () => {
  vi.stubGlobal("window", new EventTarget());
  const media = Object.assign(new EventTarget(), {
    enumerateDevices: vi.fn(async () => []),
    getUserMedia: vi.fn(),
  });
  vi.stubGlobal("navigator", { mediaDevices: media });
  vi.stubGlobal(
    "Audio",
    class {
      pause = vi.fn();
      load = vi.fn();
      removeAttribute = vi.fn();
    },
  );
  const main = await open("main");
  const chat = await open("chat");
  chat.act({
    type: "enable",
    sink: "default",
    locale: "pt-BR",
    auto: false,
    filter: null,
  });
  await vi.waitFor(() => expect(main.state().listening.enabled).toBe(true));
  chat.act({ type: "outputs" });
  await vi.waitFor(() =>
    expect(media.enumerateDevices).toHaveBeenCalledTimes(1),
  );
  await Promise.resolve();
  expect(media.getUserMedia).not.toHaveBeenCalled();
});
