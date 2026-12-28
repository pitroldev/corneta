import type { Alert, ChatMessage } from "./types";

/** An alert between two messages; messages go into the feed as they are. */
export interface AlertLine {
  id: string;
  alert: Alert;
}
export type FeedLine = ChatMessage | AlertLine;

export const isAlertLine = (line: FeedLine): line is AlertLine =>
  "alert" in line;

/** A feed and the two lists it was made from. */
export interface MixedChat {
  messages: readonly ChatMessage[];
  alerts: readonly Alert[];
  lines: readonly FeedLine[];
}

export const NO_LINES: MixedChat = { messages: [], alerts: [], lines: [] };

/** Alerts outlive the store's own limit, which a quiet chat would let grow without end. */
const MAX_LINES = 1000;

const alertLine = (alert: Alert): AlertLine => ({
  id: `alert:${alert.id}`,
  alert,
});

function byTime(
  messages: readonly ChatMessage[],
  alerts: readonly Alert[],
): FeedLine[] {
  const lines: FeedLine[] = [];
  let next = 0;
  for (const message of messages) {
    while (next < alerts.length && alerts[next].ts < message.ts)
      lines.push(alertLine(alerts[next++]));
    lines.push(message);
  }
  return lines.concat(alerts.slice(next).map(alertLine));
}

type Identified = readonly { id: string }[];

/** How many items left the start of `before`; null when `after` is not the same list further on. */
function departed(before: Identified, after: Identified): number | null {
  if (!before.length || !after.length) return before.length;
  const gone = before.findIndex(({ id }) => id === after[0].id);
  const kept = before.length - gone;
  return gone >= 0 && after[kept - 1]?.id === before[before.length - 1].id
    ? gone
    : null;
}

/**
 * Puts the alerts where they happened in the chat. New lines only enter at the end and old ones only
 * leave from the start, so nothing moves under someone reading further up.
 */
export function mixChat(
  before: MixedChat,
  messages: readonly ChatMessage[],
  alerts: readonly Alert[],
): MixedChat {
  const goneMessages = departed(before.messages, messages);
  const goneAlerts = departed(before.alerts, alerts);
  // Older messages and alerts arrive together when a window opens in the middle of a stream.
  if (
    goneMessages === null ||
    goneAlerts === null ||
    before.lines.length > MAX_LINES
  )
    return { messages, alerts, lines: byTime(messages, alerts) };

  const chatCleared = !messages.length && before.messages.length > 0;
  const alertsCleared = !alerts.length && before.alerts.length > 0;
  const lines = chatCleared
    ? []
    : alertsCleared
      ? before.lines.filter((line) => !isAlertLine(line))
      : before.lines;

  let start = 0;
  if (!chatCleared)
    for (let left = goneMessages; left > 0; start++)
      if (!isAlertLine(lines[start])) left--;
  let next = 0;
  const kept = lines
    .slice(start)
    // Moderation replaces a message with a marked copy of it.
    .map((line) => (isAlertLine(line) ? line : messages[next++]));
  return {
    messages,
    alerts,
    lines: kept.concat(
      byTime(
        messages.slice(before.messages.length - goneMessages),
        alerts.slice(before.alerts.length - goneAlerts),
      ),
    ),
  };
}

/** Whether a search finds this line; questions and mentions are never alerts. */
export function lineMatches(
  line: FeedLine,
  term: string,
  isCue: ((message: ChatMessage) => boolean) | null,
): boolean {
  if (isAlertLine(line)) {
    if (isCue) return false;
    const { user, message } = line.alert;
    return !term || includes(user, term) || includes(message, term);
  }
  return (
    (!isCue || isCue(line)) &&
    (!term || includes(line.author, term) || includes(line.text, term))
  );
}

const includes = (text: string | undefined, term: string) =>
  !!text && text.toLocaleLowerCase().includes(term);
