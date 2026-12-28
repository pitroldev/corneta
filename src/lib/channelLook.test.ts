import { describe, expect, it } from "vitest";
import { fontStack } from "../overlay/fonts";
import { SURFACES } from "../overlay/look";
import { OPTIONS } from "../overlay/options";
import { chatOptions, wornLook } from "../overlay/settings";
import { ACCOUNT_PLATFORMS, type AccountPlatform } from "../platforms";
import { brbSlateGeneration } from "./brbSlate";
import { LETTER_STACK } from "./canvasText";
import {
  channelHandle,
  channelName,
  CORNETA_FACE,
  pauseLook,
  posterLook,
  withName,
} from "./channelLook";
import { defaultConfig } from "./factory";
import type { LoginState } from "./store/types";
import type { ChannelLook, ChatSource } from "./types";

const PINK = "#ff4fa3";
const TEAL = "#2fd6c3";

const accounts = (
  known: Partial<Record<AccountPlatform, LoginState>> = {},
  state = "out",
) =>
  Object.fromEntries(
    ACCOUNT_PLATFORMS.map((id) => [id, known[id] ?? { state }]),
  ) as Record<AccountPlatform, LoginState>;
const nobody = accounts();
const reading = accounts({}, "unread");
const nina = accounts({ twitch: { state: "connected", login: "nina" } });

const source = (
  platform: ChatSource["platform"],
  value: string,
  enabled = true,
): ChatSource => ({
  id: `${platform}-${value}`,
  name: "",
  platform,
  value,
  enabled,
});
const channel = (channelLook: ChannelLook, ...chatSources: ChatSource[]) => ({
  ...defaultConfig().settings,
  channelLook,
  chatSources,
});

// The drawings themselves are compared, stroke by stroke, in the tests of the pause screen and of the
// retrospective.
describe("whoever updates without having chosen a look", () => {
  const { channelLook, lookStraightOnAir, ...before } =
    defaultConfig().settings;
  // What the native side puts where the settings of the version before had nothing.
  const updated = { ...before, channelLook: {}, lookStraightOnAir: false };

  it("starts with nothing chosen, and with changes waiting during a live", () => {
    expect({ channelLook, lookStraightOnAir }).toEqual({
      channelLook: {},
      lookStraightOnAir: false,
    });
  });

  it("keeps the pause screen, which is not even saved again", () => {
    for (const logins of [nobody, reading, nina]) {
      const look = pauseLook(updated, logins);
      expect(look).toBeNull();
      expect(brbSlateGeneration("pt-BR", look!)).toBe("corneta-slate-v3-pt-BR");
    }
  });

  it("keeps the overlays", () => {
    for (const surface of SURFACES)
      expect(wornLook(updated, surface)).toEqual(wornLook(before, surface));
    expect(chatOptions(updated)).toEqual(chatOptions(before));
  });

  it("keeps the colour and the letters of the pictures to post", () => {
    expect(posterLook(updated, nobody)).toEqual({ ...CORNETA_FACE, name: "" });
  });
});

describe("what Corneta draws for a channel", () => {
  it("keeps the pause screen it always had until something is chosen", () => {
    for (const logins of [nobody, reading, nina])
      expect(pauseLook(channel({}), logins)).toBeNull();
    expect(CORNETA_FACE.color).toBe(OPTIONS.accent.base);
  });

  it("wears what was chosen, with Corneta's own for the rest", () => {
    expect(pauseLook(channel({ color: PINK }), nobody)).toEqual({
      color: PINK,
      letters: "full",
      name: "",
    });
    expect(pauseLook(channel({ letters: "pixel" }), nina)).toEqual({
      color: CORNETA_FACE.color,
      letters: "pixel",
      name: "nina",
    });
    expect(pauseLook(channel({ name: "Nina" }), nobody)).not.toBeNull();
  });

  it("lets each drawing have its own, only while they are apart", () => {
    const look = { color: PINK, pause: { color: TEAL } };
    expect(pauseLook(channel(look), nobody)?.color).toBe(PINK);
    const apart = channel({ ...look, apart: true });
    expect(pauseLook(apart, nobody)?.color).toBe(TEAL);
    expect(posterLook(apart, nobody).color).toBe(PINK);
  });

  it("leaves the pause screen alone while only the pictures have a look", () => {
    const s = channel({ apart: true, poster: { color: TEAL } });
    expect(pauseLook(s, nobody)).toBeNull();
    expect(posterLook(s, nobody).color).toBe(TEAL);
  });

  it("writes with letters the app has at hand or the ones of the overlays", () => {
    expect(LETTER_STACK.full).toBe(fontStack(""));
    expect(LETTER_STACK.pixel).toBe(fontStack("jersey-10"));
  });
});

describe("the name of the channel", () => {
  it("is what the streamer wrote before anything else", () => {
    const look = withName({ color: PINK }, "  Nina ao vivo  ");
    expect(look).toEqual({ color: PINK, name: "Nina ao vivo" });
    expect(channelName(channel(look), nina)).toBe("Nina ao vivo");
    expect(withName(look, " ")).toEqual({ color: PINK });
  });

  it("never cuts an emoji in half", () => {
    expect(withName({}, `${"n".repeat(39)}🎮🎮`).name).toBe(
      `${"n".repeat(39)}🎮`,
    );
  });

  it("comes from the first connected account", () => {
    expect(channelName(channel({}), nina)).toBe("nina");
  });

  it("comes from the chat of an account that never says whose it is", () => {
    const logins = accounts({ kick: { state: "connected" } });
    const other = source("twitch", "outro");
    const own = source("kick", "https://kick.com/ninakick");
    expect(channelName(channel({}, other, own), logins)).toBe("ninakick");
    expect(channelName(channel({}, other), logins)).toBe("");
  });

  it("is nobody's without an account, and never Corneta's", () => {
    expect(channelName(channel({}), nobody)).toBe("");
  });

  it("is waited for while the accounts are still being read", () => {
    expect(channelName(channel({}), reading)).toBeUndefined();
    expect(pauseLook(channel({ color: PINK }), reading)).toBeUndefined();
    expect(posterLook(channel({ color: PINK }), reading).name).toBe("");
    const named = channel({ color: PINK, name: "Nina" });
    expect(pauseLook(named, reading)?.name).toBe("Nina");
  });

  it("skips chats that are off and IDs that say nothing", () => {
    expect(
      channelHandle([
        source("twitch", "desligado", false),
        source("youtube", "UCabcdefghijklmnopqrstuv"),
        source("kick", "@nina"),
      ]),
    ).toBe("nina");
    expect(channelHandle([])).toBe("");
  });
});
