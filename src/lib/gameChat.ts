import { IS_WINDOWS } from "./api/runtime";
import type { MessageKey } from "./i18n";
import type { Alert, ChatMessage, ChatPlatform } from "./types";

/** Only Windows leaves the chat over a game out of a capture of the whole screen. */
export const GAME_CHAT_TITLE: MessageKey = IS_WINDOWS
  ? "chat.game.title"
  : "chat.game.title.captured";

export type GameLine =
  | { kind: "chat"; id: string; message: ChatMessage }
  | { kind: "alert"; id: string; alert: Alert };

/** The newest messages and alerts in one list, oldest first. */
export function gameLines(
  messages: readonly ChatMessage[],
  alerts: readonly Alert[],
  filter: Record<ChatPlatform, boolean> | null,
  max: number,
): GameLine[] {
  const lines: GameLine[] = [];
  let m = messages.length - 1;
  let a = alerts.length - 1;
  while (lines.length < max && (m >= 0 || a >= 0)) {
    const message = messages[m];
    const alert = alerts[a];
    if (message && (!alert || message.ts >= alert.ts)) {
      m--;
      if (!message.deleted && (!filter || filter[message.platform]))
        lines.push({ kind: "chat", id: message.id, message });
    } else {
      a--;
      lines.push({ kind: "alert", id: alert!.id, alert: alert! });
    }
  }
  return lines.reverse();
}
