import { chatProvider } from "../platforms";
import { srcLabel } from "./chatSend";
import { chatSideKey, type State } from "./store/types";
import type { ChatPlatform, ChatSource, ViewerItem } from "./types";

/** What needs attention first comes first. */
const STATES = ["error", "connecting", "waiting", "connected"] as const;
export type ChannelState = (typeof STATES)[number];

export interface ChatChannel {
  /** Its `chatSideKey`. */
  key: string;
  platform: ChatPlatform;
  name: string;
  /** null while the chat does not read it, and while this window has no news of it. */
  state: ChannelState | null;
  audience?: ViewerItem;
}

export interface PlatformChat {
  id: ChatPlatform;
  /** The worst among its channels. */
  state: ChannelState | null;
  viewers: number | null;
  channels: ChatChannel[];
}

/** What a window knows of the chat while it is connected. */
export interface RunningChat {
  statuses: State["chatStatuses"];
  audience: readonly ViewerItem[];
  /** The settings it connected with; null in a window that did not hear it connect. */
  connectedWith: readonly ChatSource[] | null;
}

/** A channel before its first news, or after it dropped, is trying to connect. */
const stateOf = (status: string | undefined): ChannelState =>
  STATES.find((state) => state === status) ?? "connecting";

type Channels = ReadonlyMap<string, { platform: ChatPlatform; name: string }>;

/** The channels that are on, once each. */
const channelsOf = (sources: readonly ChatSource[]): Channels =>
  new Map(
    sources
      .filter(({ enabled, value }) => enabled && value.trim())
      .map((source) => {
        const { platform } = source;
        const name = srcLabel(source);
        return [chatSideKey(platform, name), { platform, name }];
      }),
  );

/** The channels the chat reads, as far as this window knows. */
const channelsRead = ({ connectedWith, statuses }: RunningChat): Channels =>
  connectedWith
    ? channelsOf(connectedWith)
    : new Map(
        Object.entries(statuses).map(([key, { platform, source }]) => [
          key,
          { platform: platform as ChatPlatform, name: source },
        ]),
      );

/**
 * The channels of the chat, by platform, in the order they were set up. One that left the settings
 * stays, at the end, until the chat connects again without it. `chat` is null while it is off.
 */
export function chatByPlatform(
  sources: readonly ChatSource[],
  chat: RunningChat | null,
): PlatformChat[] {
  const read: Channels = chat ? channelsRead(chat) : new Map();
  const audience = chat?.audience ?? [];
  const platforms = new Map<ChatPlatform, ChatChannel[]>();
  for (const [key, { platform, name }] of new Map([
    ...channelsOf(sources),
    ...read,
  ]))
    platforms.set(platform, [
      ...(platforms.get(platform) ?? []),
      {
        key,
        platform,
        name,
        state: read.has(key) ? stateOf(chat?.statuses[key]?.status) : null,
        audience: audience.find(
          (item) => item.platform === platform && item.source === name,
        ),
      },
    ]);
  return [...platforms].map(([id, own]) => ({
    id,
    state:
      STATES.find((state) => own.some((one) => one.state === state)) ?? null,
    viewers:
      audience.reduce(
        (sum, item) => sum + (item.platform === id ? (item.viewers ?? 0) : 0),
        0,
      ) || null,
    channels: own,
  }));
}

/** Whether the chat connected with other channels than the ones set up now. */
export function channelsChanged(
  sources: readonly ChatSource[],
  { connectedWith }: RunningChat,
): boolean {
  if (!connectedWith) return false;
  const read = channelsOf(connectedWith);
  const now = channelsOf(sources);
  return (
    now.size !== read.size || [...now.keys()].some((key) => !read.has(key))
  );
}

/** The platform alone names its only channel; with two, each one adds its own name. */
export function channelName(
  source: ChatSource,
  among: readonly ChatSource[],
): string {
  const platform = chatProvider(source.platform)?.name ?? source.platform;
  return among.filter((one) => one.platform === source.platform).length > 1
    ? `${platform} · ${srcLabel(source)}`
    : platform;
}
