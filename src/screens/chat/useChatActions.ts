import { useEffect, useMemo, useRef, useState } from "react";
import { resolveSendTargets, srcLabel } from "../../lib/chatSend";
import { useStore } from "../../lib/store";
import { useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import type { ChatMessage } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import {
  chatProvider,
  accountProvider,
  CHAT_PROVIDERS,
  ACCOUNT_PLATFORMS,
  type AccountPlatform,
} from "../../platforms";
export function useChatActions() {
  const t = useT(),
    config = useStore((s) => s.config),
    chatLogin = useStore((s) => s.chatLogin);
  const sources = config?.settings.chatSources ?? [];
  const connected = useStore((s) => s.chatConnected);
  const [wasConnected, setWasConnected] = useState(connected);
  useEffect(() => {
    if (connected) setWasConnected(true);
  }, [connected]);
  const chatAuth = useStore((s) => s.chatAuth);
  const accountLogin = useStore((s) => s.accountLogin);
  const moderate = useStore((s) => s.moderate);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const composerRef = useRef<HTMLInputElement>(null);
  const mentionHandles = useMemo(() => {
    const set = new Set<string>();
    for (const p of ACCOUNT_PLATFORMS) {
      const login = chatLogin[p].login?.trim().toLowerCase();
      if (login) set.add(login);
    }
    for (const src of config?.settings.chatSources ?? []) {
      if (!src.enabled) continue;
      const clean = src.value.trim().replace(/^@/, "").toLowerCase();
      if (clean && !clean.includes("/")) set.add(clean);
    }
    return [...set];
  }, [chatLogin, config?.settings.chatSources]);

  const sourceMap = useMemo(
    () =>
      new Map(
        config?.settings.chatSources?.map((x) => [
          x.platform + ":" + srcLabel(x),
          x,
        ]),
      ),
    [config?.settings.chatSources],
  );
  const sendReady = Object.fromEntries(
    ACCOUNT_PLATFORMS.map((p) => [p, chatLogin[p].state === "connected"]),
  ) as Record<AccountPlatform, boolean>;
  const { sendable: sendableSources } = resolveSendTargets(
    sources,
    "all",
    sendReady,
    chatAuth,
  );
  const sourceForMessage = (m: ChatMessage) =>
    sourceMap.get(m.platform + ":" + m.source);
  const isOwnMessage = (m: ChatMessage) => {
    const author = m.author.toLowerCase();
    return (
      m.own ||
      CHAT_PROVIDERS.some(
        (p) =>
          p.echoesOwnMessages &&
          p.account &&
          chatLogin[p.account].login?.toLowerCase() === author,
      )
    );
  };
  const modLevel = (m: ChatMessage): "full" | "delete" | "none" => {
    const src = sourceForMessage(m);
    if (!src || isOwnMessage(m)) return "none";
    const provider = chatProvider(src.platform);
    if (!provider?.account || !sendReady[provider.account]) return "none";
    // Timeouts and bans need the sender's ID, which older feed modes may not carry.
    return provider.bansNeedAuthorId && !m.authorId ? "delete" : "full";
  };
  const canReply = (m: ChatMessage) => {
    const src = sourceForMessage(m);
    if (!src || m.deleted || isOwnMessage(m)) return false;
    if (!sendableSources.some((x) => x.id === src.id)) return false;
    return !chatProvider(src.platform)?.repliesNeedNativeId || !!m.nativeId;
  };
  const startReply = (m: ChatMessage) => {
    setReplyTo(m);
    requestAnimationFrame(() => composerRef.current?.focus());
  };
  const onModerate = (m: ChatMessage, action: string) => {
    const src = sourceForMessage(m);
    if (!src) return;
    const account = chatProvider(src.platform)?.account;
    const spec = account && accountProvider(account);
    if (
      account &&
      spec?.banScope &&
      spec.banScopeNotice &&
      action !== "delete" &&
      chatLogin[account].missingScopes?.includes(spec.banScope)
    ) {
      toast.action(
        t(spec.banScopeNotice),
        t("chat.loginrow.reconnect"),
        () => void accountLogin(account, { moderation: true }),
      );
      return;
    }
    void moderate(src.id, action, {
      nativeId: m.nativeId,
      author: m.author,
      authorId: m.authorId,
    }).then(
      () =>
        toast.success(
          action === "delete"
            ? t("chat.mod.deleted")
            : action === "ban"
              ? t("chat.mod.banned")
              : t("chat.mod.timeout"),
        ),
      (e) => toast.error(errMsg(e)),
    );
  };
  return {
    connectLabel: t(
      wasConnected ? "chat.action.reconnect" : "chat.action.connect",
    ),
    modLevel,
    onModerate,
    canReply,
    startReply,
    mentionHandles,
    replyTo,
    setReplyTo,
    composerRef,
    sendableSources,
  };
}
