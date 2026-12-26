import { describe, expect, it } from "vitest";
import type { ChatMessage, StreamAlert } from "../../lib/types";
import { CHAT_PROVIDERS } from "../../platforms";
import { KINDS } from "../alerts";
import type { ShownAlert } from "../code/protocol";
import { alertEvent, alertValues, chatEvent, removalEvent } from "./events";

const api = CHAT_PROVIDERS.find(({ themes }) => themes.api)!;
const irc = CHAT_PROVIDERS.find(({ themes }) => !themes.api)!;

const message = (over: Partial<ChatMessage> = {}): ChatMessage => ({
  id: "1",
  nativeId: "native-1",
  platform: irc.id,
  source: "channel",
  author: "Maria",
  authorId: "42",
  color: "#ff0000",
  text: "🔥 oi Kappa",
  fragments: [
    { kind: "text", text: "🔥 oi " },
    {
      kind: "emote",
      text: "Kappa",
      url: "https://cdn/emoticons/v2/25/default/dark/3.0",
    },
  ],
  badges: [
    { kind: "moderator", label: "Mod" },
    { kind: "subscriber", label: "Sub" },
  ] as ChatMessage["badges"],
  ts: 1_700_000_000_000,
  ...over,
});

describe("what a Streamlabs theme hears", () => {
  it("is a chat line with the tags of IRC", () => {
    const event = chatEvent(message());
    expect(event).toMatchObject({
      from: "maria",
      body: "🔥 oi Kappa",
      platform: irc.themes.account,
      messageId: "native-1",
      command: "PRIVMSG",
      subscriber: true,
      owner: false,
      tags: {
        "display-name": "Maria",
        badges: "moderator/1,subscriber/1",
        color: "#ff0000",
        // The fire is one character, and themes count from it.
        emotes: "25:5-9",
        mod: "1",
      },
    });
  });

  it("is a chat line with the author apart where the platform has an API", () => {
    expect(chatEvent(message({ platform: api.id, badges: [] }))).toMatchObject({
      platform: api.themes.account,
      from: "Maria",
      body: "🔥 oi Kappa",
      payload: {
        authorDetails: {
          displayName: "Maria",
          channelId: "42",
          isChatModerator: false,
        },
        snippet: { displayMessage: "🔥 oi Kappa" },
      },
    });
  });

  it("carries no tag that a script could write into the page", () => {
    const hostile = "<img src=x onerror=alert(1)>";
    const reply = { author: hostile, text: hostile };
    for (const { id } of CHAT_PROVIDERS)
      expect(
        JSON.stringify(
          chatEvent(
            message({ platform: id, author: hostile, text: hostile, reply }),
          ),
        ),
      ).not.toContain("<img");
    expect(
      JSON.stringify(alertEvent(shown({ user: hostile }, hostile))),
    ).not.toContain("<img");
  });

  it("tells one line, one person and the whole chat apart", () => {
    const gone = { platform: irc.id };
    expect(
      removalEvent({ ...gone, scope: "message", nativeId: "x" }, ["x"]),
    ).toMatchObject({
      command: "CLEARMSG",
      messageId: "x",
      tags: { "target-msg-id": "x" },
      event: { type: "delete-message", data: { msgId: "x" } },
    });
    expect(
      removalEvent(
        { ...gone, scope: "user", author: "Maria", authorId: "42", seconds: 9 },
        ["x"],
      ),
    ).toMatchObject({
      command: "CLEARCHAT",
      body: "maria",
      tags: { "target-user-id": "42", "ban-duration": "9" },
    });
    const all = removalEvent({ ...gone, scope: "all" }, ["x", "y"]);
    expect(all).toMatchObject({ command: "CLEARCHAT" });
    expect(all).not.toHaveProperty("body");
  });

  it("has a kind of its own for every alert", () => {
    const kinds = KINDS.map(
      (kind) => (alertEvent(shown({ kind })) as { type: string }).type,
    );
    expect(kinds.every(Boolean)).toBe(true);
    expect(new Set(kinds)).toContain("donation");
    expect(alertEvent(shown({ kind: "tip" }, "Maria", 15))).toMatchObject({
      type: "donation",
      name: "Maria",
      from: "Maria",
      amount: 15,
      formattedAmount: "R$ 15",
      currency: "BRL",
      message: "valeu!",
      event: { type: "donation" },
    });
    expect(alertValues(shown({ kind: "resub" }, "Maria", 7)).months).toBe("7");
    expect(alertValues(shown()).messageTemplate).toBe("Maria doou R$ 15!");
  });
});

function shown(
  over: Partial<StreamAlert> = {},
  name = "Maria",
  amount = 15,
): ShownAlert {
  return {
    alert: {
      kind: "tip",
      platform: irc.id,
      user: name,
      amount,
      currency: "BRL",
      message: "valeu!",
      ...over,
    } as StreamAlert,
    phrase: "{name} doou {amount}!",
    vars: { name, amount: "R$ 15", item: "" },
    note: "",
    emoji: "💰",
    color: "#ffb21f",
    seconds: 6,
  };
}
