import { Activity, useState, type ReactNode } from "react";
import { chatLetters } from "../../lib/liveLayout";
import { useStore } from "../../lib/store";
import { LiveAlertsFeed } from "../chat/LiveFeeds";
import { QuestionsPanel } from "../chat/QuestionsPanel";

/** Out of sight in a smaller window, with what was chosen and read there waiting for the next big one. */
export function OnlyBig({
  big,
  children,
}: {
  big: boolean;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(big);
  if (big && !opened) setOpened(true);
  return (
    opened && <Activity mode={big ? "visible" : "hidden"}>{children}</Activity>
  );
}

/** What the big window keeps in sight besides the chat, the same as in the Chat screen. */
export function AlertsPanel() {
  const fontSize = useStore((s) =>
    chatLetters(s.config!.settings.alertFontSize),
  );
  return (
    <LiveAlertsFeed
      roomy
      fontSize={fontSize}
      className="col-start-1 row-span-3 row-start-2 mt-5 overflow-hidden rounded-lg bg-surface"
    />
  );
}

export function QuestionsColumn() {
  return (
    <div className="col-start-3 row-span-2 row-start-1 flex min-h-0 min-w-0 overflow-hidden rounded-lg">
      <QuestionsPanel roomy />
    </div>
  );
}
