import { afterEach, expect, it, vi } from "vitest";
import type { ChatMessage } from "../lib/types";
import { CHAT_PLATFORMS } from "../platforms";
import { createChat } from "./chat";
import { fakePage } from "./fakeDom";
import { chatOptions, type OverlaySettings } from "./settings";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const [first, second] = CHAT_PLATFORMS;

const message = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  platform: first!,
  source: "channel",
  author: "viewer",
  text: `text ${id}`,
  fragments: [],
  badges: [],
  ts: Date.now(),
  ...over,
});

function overlay(settings: OverlaySettings = {}) {
  const page = fakePage();
  const chat = createChat(page.host, "en");
  const style = (next: OverlaySettings) => chat.style(chatOptions(next));
  style(settings);
  return {
    ...chat,
    style,
    push: (id: string, over?: Partial<ChatMessage>) =>
      chat.push(message(id, over)),
    lines: () => page.all("msg"),
    ids: () => page.all("msg").map(({ dataset }) => dataset.id),
  };
}

it("keeps no more work than the lines on screen and drops it with them", () => {
  const chat = overlay({ overlayChatFadeSecs: 60 });
  for (let i = 0; i < 3000; i++) {
    chat.push(String(i));
    vi.advanceTimersByTime(20);
  }
  expect(chat.lines()).toHaveLength(12);
  expect(vi.getTimerCount()).toBe(12);
  chat.remove({ platform: first!, source: "channel", scope: "all" });
  expect(chat.lines()).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
});

it("draws a burst once, with only the newest lines, and empties when Corneta leaves", () => {
  const chat = overlay();
  for (let i = 0; i < 200; i++) chat.push(String(i));
  expect(chat.lines()).toHaveLength(0);
  vi.advanceTimersByTime(16);
  expect(chat.ids()).toEqual(
    Array.from({ length: 12 }, (_, i) => String(188 + i)),
  );
  chat.push("late");
  chat.reset();
  vi.advanceTimersByTime(16);
  expect(chat.lines()).toHaveLength(0);
});

it("counts a line's time from its arrival, whatever the message says", () => {
  const chat = overlay({ overlayChatFadeSecs: 900 });
  chat.push("old", { ts: Date.now() - 900_000 });
  chat.push("new");
  vi.advanceTimersByTime(600_000 + 499);
  expect(chat.lines()).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(chat.lines()).toHaveLength(0);
});

it("restores only lines that still have time, and doubts strange clocks", () => {
  const chat = overlay({ overlayChatFadeSecs: 60 });
  const now = Date.now();
  chat.snapshot([
    message("expired", { ts: now - 60_000 }),
    message("recent", { ts: now - 59_000 }),
    message("future", { ts: now + 60_000 }),
    message("invalid", { ts: "unknown" as unknown as number }),
  ]);
  vi.advanceTimersByTime(16);
  expect(chat.ids()).toEqual(["recent", "future", "invalid"]);
  vi.advanceTimersByTime(1500);
  expect(chat.ids()).toEqual(["future", "invalid"]);
  vi.advanceTimersByTime(59_000);
  expect(chat.lines()).toHaveLength(0);
});

it("does not play the entrance again for lines already on the stream", () => {
  const chat = overlay();
  chat.push("live");
  vi.advanceTimersByTime(16);
  expect(chat.lines()[0]!.style.animation).toBeUndefined();
  chat.snapshot([message("live")]);
  vi.advanceTimersByTime(16);
  expect(chat.lines()).toHaveLength(1);
  expect(chat.lines()[0]!.style.animation).toBe("none");
});

it("has nothing scheduled when lines never fade", () => {
  const chat = overlay();
  chat.snapshot([message("old", { ts: 1 })]);
  chat.push("new");
  vi.advanceTimersByTime(16);
  expect(chat.ids()).toEqual(["old", "new"]);
  expect(vi.getTimerCount()).toBe(0);
});

it("hides who the streamer chose to hide and brings the lines back", () => {
  const chat = overlay({
    overlayChatHideBots: true,
    overlayChatHideCommands: true,
    overlayChatHiddenNames: ["annoying"],
  });
  chat.push("person");
  chat.push("command", { text: " !song" });
  chat.push("bot", { author: "Nightbot" });
  chat.push("badge", { badges: [{ label: "BOT", kind: "bot" }] });
  chat.push("hidden", { author: "Annoying" });
  chat.push("notice", { author: "Nightbot", system: true });
  vi.advanceTimersByTime(16);
  expect(chat.ids()).toEqual(["person", "notice"]);
  chat.style({});
  expect(chat.ids()).toEqual([
    "person",
    "command",
    "bot",
    "badge",
    "hidden",
    "notice",
  ]);
});

it("brings back lines that were pushed out once there is room for them", () => {
  const chat = overlay({ overlayChatMax: 2 });
  for (const id of ["one", "two", "three", "four"]) {
    chat.push(id);
    vi.advanceTimersByTime(16);
  }
  expect(chat.ids()).toEqual(["three", "four"]);
  chat.style({ overlayChatMax: 3 });
  expect(chat.ids()).toEqual(["two", "three", "four"]);
});

it("removes what a moderator removed, and nothing else", () => {
  const chat = overlay({ overlayLook: { shape: "balloon" } });
  const from = { source: "channel", platform: first! };
  chat.push("one", { nativeId: "n1", author: "Loud", authorId: "7" });
  chat.push("two", { nativeId: "n2", author: "Loud", authorId: "8" });
  chat.push("three", { nativeId: "n1", platform: second });
  chat.push("four", { nativeId: "n4", author: "Quiet" });
  vi.advanceTimersByTime(16);
  chat.remove({ ...from, scope: "user", author: "loud", authorId: "8" });
  expect(chat.ids()).toEqual(["one", "three", "four"]);
  chat.remove({ ...from, scope: "message", nativeId: "n1" });
  expect(chat.ids()).toEqual(["three", "four"]);
  chat.remove({ ...from, scope: "user", author: "QUIET" });
  expect(chat.ids()).toEqual(["three"]);
});

it("changes clothes without losing a line or starting its time again", () => {
  const chat = overlay({ overlayChatFadeSecs: 60 });
  chat.push("one");
  chat.push("two");
  vi.advanceTimersByTime(40_000);
  const style = { overlayChatFadeSecs: 60, overlayLook: { shape: "cloud" } };
  chat.style(style as OverlaySettings);
  expect(chat.ids()).toEqual(["one", "two"]);
  expect(chat.lines().every((box) => box.classList.contains("ov-box"))).toBe(
    true,
  );
  chat.style({ overlayChatFadeSecs: 60 });
  expect(chat.lines().some((box) => box.classList.contains("ov-box"))).toBe(
    false,
  );
  vi.advanceTimersByTime(20_000 + 500);
  expect(chat.lines()).toHaveLength(0);
});

it("leaves the words of strangers as text", () => {
  const chat = overlay({ overlayLook: { avatar: true, time: true } });
  const nasty = "<img src=x onerror=alert(1)>";
  chat.push("one", {
    author: nasty,
    text: nasty,
    color: "red;background:url(//x)",
    reply: { author: nasty, text: nasty },
    badges: [{ label: nasty, kind: "vip", url: "javascript:alert(1)" }],
  });
  vi.advanceTimersByTime(16);
  const [box] = chat.lines();
  expect(box!.querySelector(".author")!.textContent).toBe(nasty);
  expect(box!.querySelector(".body")!.textContent).toBe(nasty);
  expect(JSON.stringify(box!.style)).not.toContain("url(//x)");
  expect(box!.querySelector(".badge")!.src).toBeUndefined();
});
