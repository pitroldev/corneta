import { expect, it } from "vitest";
import { shownOnStream } from "./streamChats";
import type { ChatSource } from "./types";

const source = (id: string, platform: string, name = ""): ChatSource =>
  ({ id, platform, value: `${id}-channel`, name, enabled: true }) as ChatSource;

it("hides only the chosen channel, even when another one shares its name", () => {
  const settings = {
    chatSources: [
      source("a", "twitch", "Same"),
      source("b", "kick", "Same"),
      source("c", "youtube"),
    ],
    overlayChatHidden: ["b", "c"],
  };
  const shown = (platform: string, label: string) =>
    shownOnStream(settings, { platform, source: label });
  expect(shown("twitch", "Same")).toBe(true);
  expect(shown("kick", "Same")).toBe(false);
  expect(shown("youtube", "c-channel")).toBe(false);
});

it("shows everything until a chat is turned off", () => {
  const settings = { chatSources: [source("a", "twitch")] };
  expect(
    shownOnStream(settings as never, {
      platform: "twitch",
      source: "a-channel",
    }),
  ).toBe(true);
});
