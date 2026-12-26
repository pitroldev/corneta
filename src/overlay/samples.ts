import type { AlertKind, ChatMessage, StreamAlert } from "../lib/types";
import { CHAT_PLATFORMS, type ChatPlatform } from "../platforms";
import type { StreamCounter } from "./counter";
import type { AlertRule } from "./saved";
import type { Say } from "./words";

const EMOTE = "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0";
const CLIP = "https://clips.twitch.tv/clutch";

/** One of the chats Corneta reads, so the samples show different ones. */
const platform = (at: number): ChatPlatform =>
  CHAT_PLATFORMS[at % CHAT_PLATFORMS.length]!;

const emote = { kind: "emote" as const, text: "Kappa", url: EMOTE };

/** A chat that shows every part a look can change; `ago` gives the lines believable times. */
export function sampleChat(say: Say, now = Date.now()): ChatMessage[] {
  const line = (
    ago: number,
    from: ChatPlatform,
    author: string,
    color: string,
    more: Partial<ChatMessage>,
  ): ChatMessage => {
    const text = more.fragments?.map((f) => f.text).join("") ?? "";
    return {
      id: `sample-${author}`,
      source: "sample",
      badges: [],
      fragments: [],
      text,
      ts: now - ago * 1000,
      ...more,
      platform: from,
      author,
      color,
    };
  };
  const said = (key: Parameters<Say>[0], after = "") => ({
    kind: "text" as const,
    text: say(key) + after,
  });
  return [
    line(95, platform(0), "joao_gamer", "#ff7f50", {
      badges: [{ label: say("overlay.sample.badge.sub"), kind: "subscriber" }],
      fragments: [said("overlay.sample.chat.greeting", " "), emote],
    }),
    line(70, platform(2), "Ana Paula", "#ff4e45", {
      badges: [{ label: say("overlay.sample.badge.member"), kind: "vip" }],
      highlight: "first",
      fragments: [said("overlay.sample.chat.first")],
    }),
    line(44, platform(1), "maria", "#53fc18", {
      fragments: [said("overlay.sample.chat.play")],
    }),
    // As dark as the platforms allow, for the option that lightens names.
    line(31, platform(0), "gui_dev", "#3a3aff", {
      fragments: [
        { kind: "mention", text: "@maria" },
        { kind: "text", text: ` ${say("overlay.sample.chat.question")}` },
      ],
    }),
    line(22, platform(1), "luna_tv", "#ffcf4a", {
      fragments: [emote, emote, emote],
    }),
    line(12, platform(0), "mod_da_casa", "#3ccf8e", {
      badges: [{ label: say("overlay.sample.badge.mod"), kind: "moderator" }],
      reply: { author: "maria", text: say("overlay.sample.chat.play") },
      fragments: [
        said("overlay.sample.chat.reply", " "),
        { kind: "link", text: CLIP, url: CLIP },
      ],
    }),
    line(4, platform(0), say("overlay.sample.host"), "#ff8fb1", {
      badges: [
        { label: say("overlay.sample.badge.host"), kind: "broadcaster" },
      ],
      fragments: [said("overlay.sample.chat.host")],
    }),
  ];
}

/** A message worth showing on its own; a small drawing has room for a short one. */
export function sampleHighlight(say: Say, short = false): ChatMessage {
  const [, first, play] = sampleChat(say);
  if (short) return play!;
  return {
    ...first!,
    fragments: [
      { kind: "mention", text: `@${say("overlay.sample.host")}` },
      { kind: "text", text: ` ${first!.text} ` },
      emote,
    ],
  };
}

interface Example {
  user?: string;
  /** Which of the chats it comes from. */
  from?: number;
  amount?: number;
  money?: true;
  /** Comes with something the person wrote. */
  said?: true;
}
const EXAMPLES: Record<AlertKind, Example> = {
  follow: { user: "novato99", from: 1 },
  sub: { user: "joao_gamer" },
  resub: { amount: 7, said: true },
  subgift: { user: "gui_dev", amount: 5 },
  member: { user: "Ana Paula", from: 2 },
  bits: { amount: 500, said: true },
  tip: { amount: 15, money: true, said: true },
  superchat: {
    user: "Ana Paula",
    from: 2,
    amount: 20,
    money: true,
    said: true,
  },
  raid: { user: "canal_amigo", amount: 128 },
  kicks: { from: 1, amount: 100, said: true },
  gift: { from: 3 },
  reward: { user: "gui_dev" },
  upgrade: { user: "joao_gamer" },
  payforward: { user: "gui_dev" },
  streak: { user: "joao_gamer", amount: 10 },
  charity: { amount: 25, money: true },
  milestone: { user: "gui_dev" },
};

/** An amount the streamer's rule accepts, on the wanted side of what counts as a big one. */
function amountFor(
  usual: number,
  { min = 0, big }: Pick<AlertRule, "min" | "big">,
  large: boolean,
): number {
  const amount = Math.max(usual, min);
  if (!big) return amount;
  if (large) return Math.max(amount, big.from);
  return amount < big.from ? amount : Math.max(min, Math.floor(big.from / 2));
}

/** What an alert looks like before anybody earns one. */
export function sampleAlert(
  kind: AlertKind,
  say: Say,
  rule: Pick<AlertRule, "min" | "big"> = {},
  large = false,
): StreamAlert {
  const { user = "maria", from = 0, amount, money, said } = EXAMPLES[kind];
  return {
    kind,
    user,
    platform: kind === "tip" ? "streamlabs" : platform(from),
    ...(amount && { amount: amountFor(amount, rule, large) }),
    ...(money && { currency: "BRL" }),
    ...(said && {
      fragments: [
        { kind: "text", text: `${say("overlay.sample.alert.message")} ` },
        emote,
      ],
    }),
  };
}

export const sampleCounters = (say: Say): StreamCounter[] => [
  {
    id: "deaths",
    name: say("overlay.sample.counter.deaths"),
    icon: "skull",
    value: 27,
  },
  {
    id: "wins",
    name: say("overlay.sample.counter.wins"),
    icon: "trophy",
    value: 3,
  },
];
