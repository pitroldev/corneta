/** Which messages the overlay shows, however it is drawn. */
import type { ChatDelete, ChatMessage } from "../lib/types";

export interface Filters {
  hideCommands: boolean;
  hideBots: boolean;
  /** Lowercase names whose messages stay off the stream. */
  hiddenNames: readonly string[];
}

/** As many as Corneta sends on a reconnect, so a wider limit or a removed filter has lines to show. */
export const MEMORY = 40;

/** Chat bots streamers commonly run; platforms do not always mark them. */
const BOTS = new Set([
  "botrix",
  "botrixoficial",
  "commanderroot",
  "deepbot",
  "fossabot",
  "kickbot",
  "kofistreambot",
  "livepix",
  "mixitupbot",
  "moobot",
  "nightbot",
  "own3d",
  "phantombot",
  "pokemoncommunitygame",
  "pretzelrocks",
  "restreambot",
  "sery_bot",
  "songlistbot",
  "soundalerts",
  "streamelements",
  "streamlabs",
  "streamlootsbot",
  "tangiabot",
  "wizebot",
]);

const isBot = ({ author, badges }: ChatMessage) =>
  BOTS.has((author ?? "").toLowerCase()) ||
  !!badges?.some(({ kind }) => kind === "bot");

export const passes = (m: ChatMessage, filters: Filters): boolean =>
  !(filters.hideCommands && (m.text ?? "").trim().startsWith("!")) &&
  !(filters.hideBots && !m.system && isBot(m)) &&
  !filters.hiddenNames.includes((m.author ?? "").toLowerCase());

/** Whether what a moderator did takes this message away. */
export function removes(event: ChatDelete, message: ChatMessage): boolean {
  if (
    message.platform !== event.platform ||
    (event.source != null && message.source !== event.source)
  )
    return false;
  switch (event.scope) {
    case "message":
      return !!event.nativeId && message.nativeId === event.nativeId;
    case "user":
      return event.authorId && message.authorId
        ? message.authorId === event.authorId
        : !!event.author &&
            (message.author ?? "").toLowerCase() === event.author.toLowerCase();
    case "all":
      return true;
    default:
      return false;
  }
}

/** How long ago a message was sent, for one that was already on the screen before. */
export const ageOf = (message: ChatMessage | undefined, now: number): number =>
  Number.isFinite(message?.ts) ? Math.max(0, now - message!.ts) : 0;
