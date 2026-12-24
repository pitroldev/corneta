import { describe, expect, it } from "vitest";
import { CHAT_PLATFORMS } from "../platforms";
import { gameLines } from "./gameChat";
import type { Alert, ChatMessage, ChatPlatform } from "./types";

const [first, second] = CHAT_PLATFORMS as [ChatPlatform, ChatPlatform];

const message = (ts: number, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: `m${ts}`,
  platform: first,
  source: "channel",
  author: "viewer",
  text: "hi",
  fragments: [{ kind: "text", text: "hi" }],
  badges: [],
  ts,
  ...over,
});
const alert = (ts: number): Alert => ({
  id: `a${ts}`,
  platform: first,
  source: "channel",
  kind: "follow",
  user: "viewer",
  ts,
});
const ids = (lines: { id: string }[]) => lines.map(({ id }) => id);

describe("chat over the game", () => {
  it("mixes messages and alerts in the order they arrived", () => {
    expect(
      ids(gameLines([message(1), message(4)], [alert(2), alert(5)], null, 10)),
    ).toEqual(["m1", "a2", "m4", "a5"]);
  });

  it("keeps the newest lines", () => {
    const messages = Array.from({ length: 50 }, (_, i) => message(i));
    expect(ids(gameLines(messages, [alert(47.5)], null, 3))).toEqual([
      "a47.5",
      "m48",
      "m49",
    ]);
  });

  it("leaves out moderated messages and platforms that are filtered out", () => {
    const only = Object.fromEntries(
      CHAT_PLATFORMS.map((platform) => [platform, platform === second]),
    ) as Record<ChatPlatform, boolean>;
    const messages = [
      message(1, { platform: second }),
      message(2),
      message(3, { platform: second, deleted: true }),
    ];
    expect(ids(gameLines(messages, [], only, 10))).toEqual(["m1"]);
  });
});
