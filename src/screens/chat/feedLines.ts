import { mixChat, NO_LINES, type FeedLine } from "../../lib/chatLines";
import type { Translate } from "../../lib/chatSend";
import { useStore } from "../../lib/store";
import { useChatStore } from "../../lib/store/chat";
import { toast } from "../../lib/toast";

let mixed = NO_LINES;

/** The chat of this window with its alerts in the middle. */
export function mixedLines(): readonly FeedLine[] {
  const { chatMessages, alerts } = useChatStore.getState();
  if (chatMessages !== mixed.messages || alerts !== mixed.alerts)
    mixed = mixChat(mixed, chatMessages, alerts);
  return mixed.lines;
}

/** Empties the chat of this window, with a way back for a moment. */
export function clearChat(t: Translate) {
  // The alerts leave the feed too, even while something else is on the screen.
  mixedLines();
  const undo = useStore.getState().clearChat();
  mixedLines();
  offerUndo(t, "chat.cleared", undo);
}

/** Empties the alerts of this window, with a way back for a moment. */
export function clearAlerts(t: Translate) {
  offerUndo(t, "chat.alerts.cleared", useStore.getState().clearAlerts());
}

function offerUndo(
  t: Translate,
  said: "chat.cleared" | "chat.alerts.cleared",
  undo: () => void,
) {
  toast.action(t(said), t("core.undo"), () => {
    // What comes back is older than what is on screen, so the feed is made again by time.
    mixed = NO_LINES;
    undo();
  });
}
