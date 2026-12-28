import { useState } from "react";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";

/** Connects the chat, or connects it again; the messages stay either way. */
export function useConnectChat() {
  const t = useT();
  const connectChat = useStore((s) => s.connectChat);
  const [connecting, setConnecting] = useState(false);
  const connect = async () => {
    setConnecting(true);
    try {
      await connectChat(t);
    } catch {
      toast.error(t("chat.error.connect"));
    } finally {
      setConnecting(false);
    }
  };
  return { connecting, connect };
}
