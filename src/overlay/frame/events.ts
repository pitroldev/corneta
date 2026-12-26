/** What happens on the stream, told to a theme the way Streamlabs tells it. */
import type { AlertKind, ChatDelete, ChatMessage } from "../../lib/types";
import { chatProvider } from "../../platforms";
import type { ShownAlert } from "../code/protocol";
import { tame, type Slot } from "./fill";

type Tags = Record<string, string>;

/** Twitch's own names for the badges themes look for. */
const BADGES: Record<string, string> = {
  broadcaster: "broadcaster",
  moderator: "moderator",
  vip: "vip",
  subscriber: "subscriber",
  partner: "partner",
  verified: "partner",
  staff: "staff",
  premium: "premium",
  artist: "artist-badge",
};

const has = ({ badges }: ChatMessage, kind: string) =>
  !!badges?.some((badge) => badge.kind === kind);

/** Names on Twitch and the like are lowercase, whatever the person made theirs look like. */
const loginOf = (author: string) =>
  /^\w+$/.test(author) ? author.toLowerCase() : author;

/** Which letters are an emote, as `25:0-4`; positions count characters, not units of memory. */
function emoteTag({ fragments = [] }: ChatMessage): string {
  const found = new Map<string, string[]>();
  let at = 0;
  for (const { kind, text = "", url } of fragments) {
    const { length } = [...text];
    const id =
      kind === "emote" && url?.match(/\/emoticons\/v\d\/([\w-]+)\//)?.[1];
    if (id && length)
      found.set(id, [...(found.get(id) ?? []), `${at}-${at + length - 1}`]);
    at += length;
  }
  return [...found].map(([id, places]) => `${id}:${places.join()}`).join("/");
}

/** Spaces travel escaped inside a tag. */
const packed = (text: string) => tame(text).replace(/ /g, "\\s");

const idOf = (m: ChatMessage) => m.nativeId ?? m.id;

function chatTags(m: ChatMessage): Tags {
  const flag = (on: boolean) => (on ? "1" : "0");
  const mod = has(m, "moderator");
  return {
    "badge-info": "",
    badges: (m.badges ?? [])
      .flatMap(({ kind }) => (BADGES[kind] ? `${BADGES[kind]}/1` : []))
      .join(),
    color: m.color ?? "",
    "display-name": tame(m.author ?? ""),
    emotes: emoteTag(m),
    "first-msg": flag(m.highlight === "first"),
    flags: "",
    id: idOf(m),
    mod: flag(mod),
    "returning-chatter": flag(m.highlight === "returning"),
    "room-id": "0",
    subscriber: flag(has(m, "subscriber")),
    "tmi-sent-ts": String(m.ts),
    turbo: "0",
    "user-id": m.authorId ?? "",
    "user-type": mod ? "mod" : "",
    ...(m.highlight === "highlighted" && { "msg-id": "highlighted-message" }),
    ...(m.reply && {
      "reply-parent-display-name": tame(m.reply.author),
      "reply-parent-msg-body": packed(m.reply.text),
      "reply-parent-msg-id": "0",
      "reply-parent-user-id": "0",
      "reply-parent-user-login": loginOf(tame(m.reply.author)),
    }),
  };
}

/** A line of the chat, with the fields each platform really sends. */
export function chatEvent(m: ChatMessage): object {
  const { account = `${m.platform}_account`, api } =
    chatProvider(m.platform)?.themes ?? {};
  const author = tame(m.author ?? "");
  const said = tame(m.text ?? "");
  const common = {
    priority: 10,
    pic: "",
    owner: has(m, "broadcaster"),
    subscriber: has(m, "subscriber"),
    platform: account,
    platformAccountId: null,
    messageId: idOf(m),
    access_token: null,
  };
  if (api) {
    const person = {
      channelId: m.authorId ?? "",
      channelUrl: m.authorId
        ? `http://www.youtube.com/channel/${m.authorId}`
        : "",
      displayName: author,
      profileImageUrl: "",
      isVerified: has(m, "verified"),
      isChatOwner: has(m, "broadcaster"),
      isChatSponsor: has(m, "subscriber"),
      isChatModerator: has(m, "moderator"),
    };
    return {
      ...common,
      from: author,
      body: said,
      command: "youtube#liveChatMessage",
      tags: person,
      payload: {
        kind: "youtube#liveChatMessage",
        etag: "",
        id: idOf(m),
        snippet: {
          type: "textMessageEvent",
          liveChatId: "",
          authorChannelId: person.channelId,
          publishedAt: new Date(m.ts || 0).toISOString(),
          hasDisplayContent: true,
          displayMessage: said,
          textMessageDetails: { messageText: said },
        },
        authorDetails: person,
      },
      userType: "",
    };
  }
  const tags = chatTags(m);
  const body = m.action ? `\u0001ACTION ${said}\u0001` : said;
  return {
    ...common,
    from: loginOf(author),
    body,
    command: "PRIVMSG",
    tags,
    payload: {
      raw: "",
      tags,
      prefix: "",
      command: "PRIVMSG",
      params: ["#channel"],
      crlf: body,
    },
    userType: tags["user-type"] || "user",
    to: "#channel",
  };
}

/** Something a moderator took away: one line, everything somebody said, or the whole chat. */
export function removalEvent(
  event: ChatDelete,
  ids: readonly string[],
): object {
  const account =
    chatProvider(event.platform)?.themes.account ?? `${event.platform}_account`;
  const tags: Tags = {
    "room-id": "0",
    ...(event.scope === "message" && { "target-msg-id": event.nativeId ?? "" }),
    ...(event.scope === "user" && {
      "target-user-id": event.authorId ?? "",
      ...(event.seconds && { "ban-duration": String(event.seconds) }),
    }),
  };
  return {
    command: event.scope === "message" ? "CLEARMSG" : "CLEARCHAT",
    tags,
    platform: account,
    to: "#channel",
    ...(event.scope === "user" && {
      body: loginOf(tame(event.author ?? "")),
    }),
    ...(event.scope === "message" && { messageId: event.nativeId }),
    // Some themes hear about it this way.
    event: { type: "delete-message", data: { msgId: ids[0] } },
  };
}

/** Streamlabs has fewer kinds of alert, so some of Corneta's share one. */
const TYPES: Record<AlertKind, string> = {
  follow: "follow",
  sub: "subscription",
  resub: "resub",
  subgift: "subscription",
  member: "subscription",
  upgrade: "subscription",
  payforward: "subscription",
  bits: "bits",
  tip: "donation",
  superchat: "superchat",
  raid: "raid",
  kicks: "bits",
  gift: "donation",
  reward: "loyalty_store_redemption",
  streak: "resub",
  charity: "streamlabscharitydonation",
  milestone: "follow",
};

/** Every value a theme can ask for about an alert, by the name Streamlabs gives it. */
export function alertValues(shown: ShownAlert): Record<string, string> {
  const { alert: a, vars, phrase, note } = shown;
  const type = TYPES[a.kind] ?? a.kind;
  const count = String(a.amount ?? 1);
  return {
    name: vars.name,
    user: vars.name,
    from: vars.name,
    gifter: vars.name,
    amount: vars.amount,
    formattedAmount: vars.amount,
    formatted_amount: vars.amount,
    count,
    months: a.kind === "resub" || a.kind === "streak" ? count : "1",
    currency: a.currency ?? "",
    product: vars.item,
    title: vars.item,
    event: type,
    eventType: type,
    messageTemplate: phrase.replace(
      /\{(name|amount|item)\}/g,
      (_, key: keyof typeof vars) => vars[key],
    ),
    userMessage: a.message || note,
    message: a.message || note,
  };
}

/** The same values as the slots of the page, all of them text. */
export const alertSlots = (shown: ShownAlert): Map<string, Slot> =>
  new Map(
    Object.entries(alertValues(shown)).map(([name, text]) => [name, { text }]),
  );

export function alertEvent(shown: ShownAlert): object {
  const { alert: a } = shown;
  const values = Object.fromEntries(
    Object.entries(alertValues(shown)).map(([name, text]) => [
      name,
      tame(text),
    ]),
  );
  const event = {
    ...values,
    type: values.event,
    for:
      chatProvider(a.platform ?? "")?.themes.account ??
      (a.platform || "streamlabs"),
    platform: a.platform ?? "",
    amount: a.amount ?? values.amount,
    months: Number(values.months),
    count: Number(values.count),
  };
  return { ...event, event };
}
