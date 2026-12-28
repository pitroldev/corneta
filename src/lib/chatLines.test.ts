import { describe, expect, it } from "vitest";
import { CHAT_PLATFORMS } from "../platforms";
import {
  lineMatches,
  mixChat,
  NO_LINES,
  type FeedLine,
  type MixedChat,
} from "./chatLines";
import type { Alert, ChatMessage, ChatPlatform } from "./types";

const platform = CHAT_PLATFORMS[0] as ChatPlatform;

const message = (
  id: number,
  ts = id,
  over: Partial<ChatMessage> = {},
): ChatMessage => ({
  id: `m${id}`,
  platform,
  source: "channel",
  author: "viewer",
  text: "hi",
  fragments: [{ kind: "text", text: "hi" }],
  badges: [],
  ts,
  ...over,
});
const alert = (id: number, ts = id, over: Partial<Alert> = {}): Alert => ({
  id: `${id}`,
  platform,
  source: "channel",
  kind: "follow",
  user: "viewer",
  ts,
  ...over,
});
const messages = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => message(from + i));
const ids = ({ lines }: { lines: readonly FeedLine[] }) =>
  lines.map(({ id }) => id).join(" ");
const mixed = (chat: ChatMessage[], alerts: Alert[]): MixedChat =>
  mixChat(NO_LINES, chat, alerts);

describe("alerts in the middle of the chat", () => {
  it("opens with both lists in the order they happened", () => {
    expect(ids(mixed([message(2), message(5)], [alert(1), alert(3)]))).toBe(
      "alert:1 m2 alert:3 m5",
    );
  });

  it("puts what is new at the end, even when its platform dates it earlier", () => {
    const chat = messages(1, 3);
    const first = mixed(chat, []);
    const second = mixChat(first, chat, [alert(9, 2)]);
    expect(ids(second)).toBe("m1 m2 m3 alert:9");
    expect(ids(mixChat(second, [...chat, message(4, 1)], [alert(9, 2)]))).toBe(
      "m1 m2 m3 alert:9 m4",
    );
  });

  it("only loses lines from its start when the chat drops its oldest messages", () => {
    const chat = messages(1, 5);
    const alerts = [alert(1, 0.5), alert(2, 1.5), alert(3, 3.5)];
    const before = mixed(chat, alerts);
    expect(ids(before)).toBe("alert:1 m1 alert:2 m2 m3 alert:3 m4 m5");
    const after = mixChat(before, [...chat.slice(2), message(6)], alerts);
    expect(ids(after)).toBe("m3 alert:3 m4 m5 m6");
  });

  it("keeps an alert in its place after the list of alerts forgets it", () => {
    const chat = messages(1, 3);
    const alerts = [alert(1, 1.5), alert(2, 2.5)];
    const before = mixed(chat, alerts);
    const after = mixChat(before, chat, [alerts[1], alert(3)]);
    expect(ids(after)).toBe("m1 alert:1 m2 alert:2 m3 alert:3");
  });

  it("marks a moderated message where it is", () => {
    const chat = messages(1, 3);
    const before = mixed(chat, [alert(1, 1.5)]);
    const removed = { ...chat[1], deleted: true };
    const after = mixChat(before, [chat[0], removed, chat[2]], [alert(1, 1.5)]);
    expect(ids(after)).toBe("m1 alert:1 m2 m3");
    expect(after.lines[2]).toBe(removed);
    expect(after.lines[1]).toBe(before.lines[1]);
  });

  it("empties with the chat and does not bring the old alerts back", () => {
    const alerts = [alert(1, 1.5), alert(2, 9)];
    const cleared = mixChat(mixed(messages(1, 3), alerts), [], alerts);
    expect(ids(cleared)).toBe("");
    expect(ids(mixChat(cleared, [message(10)], [...alerts, alert(3)]))).toBe(
      "alert:3 m10",
    );
  });

  it("loses only the alerts when they are cleared", () => {
    const chat = messages(1, 3);
    const cleared = mixChat(mixed(chat, [alert(1, 1.5)]), chat, []);
    expect(ids(cleared)).toBe("m1 m2 m3");
    expect(ids(mixChat(cleared, [...chat, message(4)], []))).toBe(
      "m1 m2 m3 m4",
    );
  });

  it("sorts by time again when older messages show up in front", () => {
    const before = mixed([message(5)], [alert(1, 6)]);
    const after = mixChat(before, messages(1, 5), [alert(2, 2.5), alert(1, 6)]);
    expect(ids(after)).toBe("m1 m2 alert:2 m3 m4 m5 alert:1");
  });

  it("gives the same lines for the same lists", () => {
    const chat = messages(1, 4);
    const alerts = [alert(1, 2.5)];
    const once = mixed(chat, alerts);
    expect(mixChat(once, chat, alerts).lines).toEqual(once.lines);
  });

  it("does not grow without end while nobody chats", () => {
    let state = NO_LINES;
    let kept: Alert[] = [];
    for (let i = 1; i <= 1500; i++) {
      kept = [...kept, alert(i)].slice(-100);
      state = mixChat(state, [], kept);
    }
    expect(state.lines.length).toBeLessThanOrEqual(1001);
    expect(state.lines[state.lines.length - 1]?.id).toBe("alert:1500");
  });
});

describe("searching the feed", () => {
  const line = (over: Partial<Alert>) =>
    mixed([], [alert(1, 1, over)]).lines[0];

  it("finds who sent an alert and what they wrote", () => {
    expect(lineMatches(line({ user: "Bia Reis" }), "bia", null)).toBe(true);
    expect(lineMatches(line({ message: "Boa Live" }), "live", null)).toBe(true);
    expect(lineMatches(line({ user: "Bia Reis" }), "leo", null)).toBe(false);
  });

  it("leaves alerts out of the questions and the mentions", () => {
    expect(lineMatches(line({ user: "Bia" }), "", () => true)).toBe(false);
    expect(lineMatches(message(1), "", () => true)).toBe(true);
    expect(lineMatches(message(1), "", () => false)).toBe(false);
  });
});
