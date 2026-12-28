/** The colour, the letters and the name on what Corneta draws for viewers outside the overlays. */
import {
  ACCOUNT_PLATFORMS,
  chatProvider,
  type AccountPlatform,
} from "../platforms";
import { normalizeChatChannel } from "./chatChannel";
import type { LoginState } from "./store/types";
import type { AppSettings, ChannelLook, ChatSource, Face } from "./types";

/** Matches the native limit. */
export const MAX_CHANNEL_NAME = 40;

/** What was drawn before anybody could choose. */
export const CORNETA_FACE: Required<Face> = {
  color: "#ffb323",
  letters: "full",
};

type Logins = Record<AccountPlatform, LoginState>;
type LookSettings = Pick<AppSettings, "channelLook" | "chatSources">;

export type Drawing = "pause" | "poster";
export interface DrawnLook extends Required<Face> {
  /** Empty when nobody knows it, and then the drawing has no place for it. */
  name: string;
}

/** The handle people know the channel by; an ID says nothing to them. */
export function channelHandle(
  sources: readonly ChatSource[],
  account?: AccountPlatform,
): string {
  for (const { enabled, platform, value } of sources) {
    if (!enabled) continue;
    if (account && chatProvider(platform)?.account !== account) continue;
    const channel = normalizeChatChannel(platform, value);
    if (
      /^@?[\p{L}\p{N}._-]{2,24}$/u.test(channel) &&
      !/^UC.{22}$/.test(channel)
    )
      return channel.replace(/^@/, "");
  }
  return "";
}

/**
 * What the streamer wrote, or else the name of a connected account; empty without one, and undefined
 * while nobody knows yet which accounts are connected.
 */
export function channelName(
  { channelLook, chatSources }: LookSettings,
  logins: Logins,
): string | undefined {
  if (channelLook.name) return channelLook.name;
  for (const account of ACCOUNT_PLATFORMS) {
    const { state, login } = logins[account];
    if (state !== "connected") continue;
    // Some accounts never say whose they are, and the channel of their chat does.
    const name = login || channelHandle(chatSources, account);
    if (name) return name;
  }
  return ACCOUNT_PLATFORMS.some((id) => logins[id].state === "unread")
    ? undefined
    : "";
}

export function withName(look: ChannelLook, typed: string): ChannelLook {
  const { name: _, ...rest } = look;
  // By code point, like the native side, so an emoji is never cut in half.
  const name = [...typed.trim()].slice(0, MAX_CHANNEL_NAME).join("").trim();
  return name ? { ...rest, name } : rest;
}

function chosenFace(look: ChannelLook, drawing: Drawing): Face {
  const own = look.apart ? look[drawing] : undefined;
  return {
    color: own?.color ?? look.color,
    letters: own?.letters ?? look.letters,
  };
}

export function drawnFace(look: ChannelLook, drawing: Drawing): Required<Face> {
  const { color, letters } = chosenFace(look, drawing);
  return {
    color: color ?? CORNETA_FACE.color,
    letters: letters ?? CORNETA_FACE.letters,
  };
}

/** Whether the streamer chose anything this drawing shows. Until then it stays as it always was. */
export function isDressed(look: ChannelLook, drawing: Drawing): boolean {
  const { color, letters } = chosenFace(look, drawing);
  return !!(color || letters || look.name);
}

/** Whether two looks come out the same, however each of them says it. */
export const sameDrawings = (a: ChannelLook, b: ChannelLook): boolean =>
  a.name === b.name &&
  (["pause", "poster"] as const).every((drawing) => {
    const [x, y] = [drawnFace(a, drawing), drawnFace(b, drawing)];
    return (
      x.color === y.color &&
      x.letters === y.letters &&
      isDressed(a, drawing) === isDressed(b, drawing)
    );
  });

/** What the pictures to post are drawn with. */
export const posterLook = (s: LookSettings, logins: Logins): DrawnLook => ({
  ...drawnFace(s.channelLook, "poster"),
  name: channelName(s, logins) ?? "",
});

/**
 * What the pause screen is drawn with: null for the one Corneta always had, and undefined while its
 * name is still to be known.
 */
export function pauseLook(
  s: LookSettings,
  logins: Logins,
): DrawnLook | null | undefined {
  if (!isDressed(s.channelLook, "pause")) return null;
  const name = channelName(s, logins);
  return name === undefined
    ? undefined
    : { ...drawnFace(s.channelLook, "pause"), name };
}
