import { afterEach, expect, it, vi } from "vitest";
import { CHAT_PLATFORMS } from "../platforms";
import { fakePage } from "./fakeDom";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

interface Socket {
  address: string;
  onmessage(event: { data: string }): void;
  onclose(): void;
}

/** The page as OBS opens it, from the address it was given. */
async function open(address: string) {
  const page = fakePage();
  const sockets: Socket[] = [];
  const reload = vi.fn();
  const { host, pathname, search } = new URL(address, "http://127.0.0.1:7393");
  vi.stubGlobal("location", { host, pathname, search, reload });
  vi.stubGlobal(
    "WebSocket",
    class {
      constructor(readonly address: string) {
        sockets.push(this as unknown as Socket);
      }
      close() {}
    },
  );
  vi.stubEnv("DEV", false);
  vi.resetModules();
  await import("./page");
  const last = () => sockets[sockets.length - 1]!;
  return {
    ...page,
    sockets,
    reload,
    send: (frame: unknown) =>
      last().onmessage({
        data: typeof frame === "string" ? frame : JSON.stringify(frame),
      }),
    wear: (data: object) =>
      last().onmessage({ data: JSON.stringify({ event: "style", data }) }),
    close: () => last().onclose(),
    /** One drawn frame. */
    draw: () => vi.advanceTimersByTime(16),
    texts: (name: string) => page.all(name).map((node) => node.textContent),
  };
}

const line = (id: string, more: object = {}) => ({
  id,
  platform: CHAT_PLATFORMS[0],
  source: "channel",
  author: "viewer",
  text: id,
  fragments: [],
  badges: [],
  ts: Date.now(),
  ...more,
});

it("wears what the app sends, from the address without options", async () => {
  const page = await open("/chat");
  expect(page.sockets[0]!.address).toBe("ws://127.0.0.1:7393/chat-ws?style=1");
  page.wear({ overlayLook: { shape: "cloud" }, overlayChatMax: 2 });
  ["one", "two", "three"].forEach((id) => page.send(line(id)));
  page.draw();
  expect(page.texts("body")).toEqual(["two", "three"]);
  expect(page.all("msg")[0]!.classList.contains("ov-box")).toBe(true);
});

it("keeps what an old address of the source decided, and says so", async () => {
  const page = await open("/chat?max=1&nocmd=1");
  expect(page.sockets[0]!.address).toBe(
    "ws://127.0.0.1:7393/chat-ws?style=1&pinned=1",
  );
  page.wear({ overlayChatMax: 5, overlayChatHideCommands: false });
  ["one", "two", "!three"].forEach((id) => page.send(line(id)));
  page.draw();
  expect(page.texts("body")).toEqual(["two"]);
});

it("does not draw again for a change that is not its own", async () => {
  const page = await open("/chat");
  page.send(line("one"));
  page.draw();
  const [box] = page.all("msg");
  page.wear({ overlayCounterPosition: "top-left", overlayPosition: "center" });
  expect(page.all("msg")[0]).toBe(box);
});

it("leaves the screen when the app takes it off, and comes back", async () => {
  const page = await open("/alerts");
  const wear = (overlayOff: string[]) =>
    page.wear({ overlaySound: false, overlayOff });
  const follow = {
    kind: "follow",
    platform: CHAT_PLATFORMS[0],
    user: "viewer",
  };
  wear(["alerts"]);
  expect(document.body.style.display).toBe("none");
  page.send(follow);
  wear(["chat"]);
  expect(document.body.style.display).toBe("");
  expect(page.all("alert")).toHaveLength(0);
  page.send(follow);
  expect(page.all("alert")).toHaveLength(1);
});

it("survives a broken frame", async () => {
  const page = await open("/counter");
  page.send({ counters: [{ id: "a", name: "Wins", icon: "star", value: 1 }] });
  page.send("{ broken");
  page.send("null");
  page.send({ counters: null });
  expect(page.texts("name")).toEqual(["Wins"]);
});

it("keeps the last number while Corneta is away and picks up the new one", async () => {
  const page = await open("/counter");
  const wins = { id: "a", name: "Wins", icon: "star", value: 1 };
  page.send({ counters: [wins] });
  page.close();
  expect(page.texts("value")).toEqual(["1"]);
  vi.advanceTimersByTime(400);
  expect(page.sockets).toHaveLength(2);
  page.send({ counters: [{ ...wins, value: 2 }] });
  expect(page.texts("value")).toEqual(["2"]);
});

it("opens again in the language the app changes to", async () => {
  const page = await open("/alerts");
  page.wear({ lang: "en" });
  expect(page.reload).not.toHaveBeenCalled();
  page.wear({ lang: "es" });
  expect(page.reload).toHaveBeenCalled();
});

it("shows the highlighted message for as long as it was asked to", async () => {
  const page = await open("/highlight");
  const show = (id: string, durationMs: number) =>
    page.send({ type: "show", message: line(id), durationMs });
  show("first", 5000);
  vi.advanceTimersByTime(4000);
  show("second", 5000);
  vi.advanceTimersByTime(4999);
  expect(page.texts("body")).toEqual(["second"]);
  vi.advanceTimersByTime(1 + 210);
  expect(page.texts("body")).toEqual([]);
  show("third", 0);
  vi.advanceTimersByTime(600_000);
  expect(page.texts("body")).toEqual(["third"]);
  page.close();
  vi.advanceTimersByTime(210);
  expect(page.texts("body")).toEqual([]);
});
