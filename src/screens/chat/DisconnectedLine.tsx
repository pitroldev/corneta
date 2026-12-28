import { WifiOff } from "lucide-react";
import { Button } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { useChatStore } from "../../lib/store/chat";

/** Says that the messages on the screen are old; an empty chat already offers to connect. */
export function DisconnectedLine({
  label,
  connecting,
  onConnect,
}: {
  label: string;
  connecting: boolean;
  onConnect: () => void;
}) {
  const t = useT();
  const connected = useStore((s) => s.chatConnected);
  const hasMessages = useChatStore((s) => s.chatMessages.length > 0);
  if (connected || !hasMessages) return null;
  return (
    <div
      role="status"
      className="flex h-11 shrink-0 items-center gap-2 border-b border-border-soft bg-surface-2/60 pr-1.5 pl-3 text-[13px] text-ink-muted"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {t("chat.feed.empty.disconnected.title")}
      </span>
      <Button
        size="sm"
        loading={connecting}
        onClick={onConnect}
        className="bg-surface-3"
      >
        {label}
      </Button>
    </div>
  );
}
