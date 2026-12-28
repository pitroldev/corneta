import { describe, expect, it } from "vitest";
import {
  channelName,
  channelsChanged,
  chatByPlatform,
  type RunningChat,
} from "./chatPlatforms";
import { chatSideKey } from "./store/types";
import type { ChatPlatform, ChatSource, ViewerItem } from "./types";

const source = (
  platform: ChatPlatform,
  value: string,
  extra: Partial<ChatSource> = {},
): ChatSource => ({
  id: `${platform}-${value}`,
  platform,
  value,
  name: "",
  enabled: true,
  ...extra,
});
type News = [platform: ChatPlatform, name: string, status: string];
const running = (
  connectedWith: ChatSource[] | null,
  news: News[] = [],
  audience: ViewerItem[] = [],
): RunningChat => ({
  connectedWith,
  audience,
  statuses: Object.fromEntries(
    news.map(([platform, name, status]) => [
      chatSideKey(platform, name),
      { platform, source: name, status },
    ]),
  ),
});
const watching = (
  platform: ChatPlatform,
  name: string,
  viewers: number | null,
): ViewerItem => ({ platform, source: name, viewers, live: true });

describe("chat by platform", () => {
  it("lists the channels that are on before the chat connects", () => {
    const platforms = chatByPlatform(
      [
        source("kick", "bia"),
        source("twitch", "bia", { name: "Bia" }),
        source("youtube", "bia", { enabled: false }),
        source("cinefy", "  "),
      ],
      null,
    );
    expect(platforms.map(({ id, state }) => [id, state])).toEqual([
      ["kick", null],
      ["twitch", null],
    ]);
    expect(platforms[1].channels[0].name).toBe("Bia");
  });

  it("shows the worst state among the channels of a platform", () => {
    const channels = [
      source("twitch", "one"),
      source("twitch", "two"),
      source("kick", "one"),
    ];
    const states = (...news: News[]) =>
      chatByPlatform(channels, running(channels, news)).map(
        ({ state }) => state,
      );
    expect(
      states(
        ["twitch", "one", "connected"],
        ["twitch", "two", "error"],
        ["kick", "one", "waiting"],
      ),
    ).toEqual(["error", "waiting"]);
    expect(
      states(
        ["twitch", "one", "connected"],
        ["twitch", "two", "connected"],
        ["kick", "one", "connected"],
      ),
    ).toEqual(["connected", "connected"]);
  });

  it("connects until the first news of a channel, and again when it drops", () => {
    const kick = [source("kick", "bia")];
    const state = (...news: News[]) =>
      chatByPlatform(kick, running(kick, news))[0].state;
    expect(state()).toBe("connecting");
    expect(state(["kick", "bia", "connected"])).toBe("connected");
    expect(state(["kick", "bia", "disconnected"])).toBe("connecting");
  });

  it("claims nothing in a window that did not hear the chat connect", () => {
    const channels = [source("twitch", "bia"), source("kick", "bia")];
    expect(
      chatByPlatform(channels, running(null, [["kick", "bia", "waiting"]])).map(
        ({ state }) => state,
      ),
    ).toEqual([null, "waiting"]);
  });

  it("says nothing of a channel the chat did not connect with", () => {
    const twitch = source("twitch", "bia");
    expect(
      chatByPlatform(
        [twitch, source("kick", "new")],
        running([twitch], [["twitch", "bia", "connected"]]),
      ).map(({ state }) => state),
    ).toEqual(["connected", null]);
  });

  it("keeps a channel that left the settings while the chat reads it", () => {
    const [twitch, kick] = [source("twitch", "bia"), source("kick", "old")];
    const news: News[] = [
      ["twitch", "bia", "connected"],
      ["kick", "old", "connected"],
    ];
    const ids = (chat: RunningChat | null) =>
      chatByPlatform([twitch], chat).map(({ id }) => id);
    expect(ids(running([kick, twitch], news))).toEqual(["twitch", "kick"]);
    expect(ids(running(null, news))).toEqual(["twitch", "kick"]);
    // Its last state is still around after the chat connects without it.
    expect(ids(running([twitch], news))).toEqual(["twitch"]);
    expect(ids(null)).toEqual(["twitch"]);
  });

  it("joins a channel that was set up twice", () => {
    const [platform] = chatByPlatform(
      [source("kick", "bia"), source("kick", "bia", { id: "again" })],
      null,
    );
    expect(platform.channels).toHaveLength(1);
  });

  it("adds up the audience of a platform and hides an unknown one", () => {
    const channels = [
      source("twitch", "one"),
      source("twitch", "two"),
      source("kick", "one"),
    ];
    const platforms = chatByPlatform(
      channels,
      running(
        channels,
        [],
        [
          watching("twitch", "one", 800),
          watching("twitch", "two", 42),
          watching("kick", "one", null),
        ],
      ),
    );
    expect(platforms.map(({ viewers }) => viewers)).toEqual([842, null]);
    expect(platforms[0].channels[1].audience?.viewers).toBe(42);
  });
});

describe("a change in the channels", () => {
  const twitch = source("twitch", "bia");
  const kick = source("kick", "bia");
  const off = source("youtube", "bia", { enabled: false });

  it("is not the wait for the first news", () => {
    expect(channelsChanged([twitch, kick], running([twitch, kick]))).toBe(
      false,
    );
    expect(channelsChanged([kick, twitch, off], running([twitch, kick]))).toBe(
      false,
    );
    expect(channelsChanged([], running([]))).toBe(false);
  });

  it("is a channel that joined, left or got another name", () => {
    const changed = (now: ChatSource[]) =>
      channelsChanged(now, running([twitch, kick]));
    expect(changed([twitch, kick, { ...off, enabled: true }])).toBe(true);
    expect(changed([twitch])).toBe(true);
    expect(changed([twitch, { ...kick, name: "Bia" }])).toBe(true);
  });

  it("is unknown to a window that did not hear the chat connect", () => {
    expect(
      channelsChanged(
        [twitch, kick],
        running(null, [["twitch", "bia", "connected"]]),
      ),
    ).toBe(false);
  });
});

describe("channel name", () => {
  it("adds the channel only when the platform has more than one", () => {
    const [one, two, kick] = [
      source("twitch", "one"),
      source("twitch", "two", { name: "Second" }),
      source("kick", "one"),
    ];
    expect(channelName(one, [one, kick])).toBe("Twitch");
    expect(channelName(two, [one, two, kick])).toBe("Twitch · Second");
    expect(channelName(kick, [one, two, kick])).toBe("Kick");
  });
});
