import { useState, useRef, type RefObject } from "react";
import { Send, Reply, X } from "lucide-react";
import { Select } from "../../components/Select";
import { Input, Button } from "../../components/ui";
import {
  resolveSendTargets,
  srcLabel,
  sendMaxLength,
  sendStatusLine,
} from "../../lib/chatSend";
import { useT } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";
import { useStore } from "../../lib/store";
import type { ChatMessage } from "../../lib/types";
import { ACCOUNT_PLATFORMS, type AccountPlatform } from "../../platforms";

export function ChatComposer({
  compact = false,
  replyTo = null,
  onReply,
  inputRef,
}: {
  compact?: boolean;
  replyTo?: ChatMessage | null;
  onReply?: (m: ChatMessage | null) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const t = useT();
  const sources = useStore((s) => s.config?.settings.chatSources) ?? [];
  const chatLogin = useStore((s) => s.chatLogin);
  const fallback = useRef<HTMLInputElement>(null);
  const composerRef = inputRef ?? fallback;
  const setReplyTo = (message: ChatMessage | null) => onReply?.(message);
  const chatAuth = useStore((s) => s.chatAuth);
  const sendChat = useStore((s) => s.sendChat);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendTo, setSendTo] = useState("all");
  const sendReady = Object.fromEntries(
    ACCOUNT_PLATFORMS.map((p) => [p, chatLogin[p].state === "connected"]),
  ) as Record<AccountPlatform, boolean>;
  const {
    sendable: sendableSources,
    effectiveSendTo,
    targets: sendTargets,
    canSend: ready,
  } = resolveSendTargets(
    sources,
    replyTo
      ? (sources.find(
          (x) =>
            x.platform === replyTo.platform && srcLabel(x) === replyTo.source,
        )?.id ?? sendTo)
      : sendTo,
    sendReady,
    chatAuth,
  );
  const sourceForMessage = (m: ChatMessage) =>
    sources.find((x) => x.platform === m.platform && srcLabel(x) === m.source);
  const replySource = replyTo ? sourceForMessage(replyTo) : undefined;
  const invalidReply =
    !!replyTo &&
    (!replySource ||
      sendTargets.length !== 1 ||
      sendTargets[0]?.id !== replySource.id);
  const canSend = ready && !invalidReply;
  const deliver = async (text: string, ids: string[]) => {
    const result = await sendChat(text, ids);
    if (result?.failures.length) {
      const failed = result.failures.map((f) => f.id);
      toast.errorAction(
        t("chat.send.partial", {
          accepted: result.accepted.length,
          total: result.accepted.length + failed.length,
          channels: result.failures.map((f) => f.label).join(", "),
        }),
        t("chat.send.retry"),
        () => {
          void deliver(text, failed).catch((e) => toast.error(errMsg(e)));
        },
      );
    }
  };
  const doSend = async () => {
    const text = draft.trim();
    if (
      !text ||
      sending ||
      !canSend ||
      (replyTo && !replySource) ||
      (limit != null && draft.length > limit)
    )
      return;
    setSending(true);
    try {
      if (replyTo && replySource) {
        await sendChat(text, [replySource.id], {
          nativeId: replyTo.nativeId,
          author: replyTo.author,
        });
        setReplyTo(null);
      } else {
        await deliver(
          text,
          sendTargets.map((x) => x.id),
        );
      }
      setDraft("");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSending(false);
    }
  };
  const unavailable =
    !replyTo && effectiveSendTo !== "all" && !sendTargets.length;
  const sendStatus = unavailable
    ? t("chat.send.unavailable")
    : invalidReply
      ? t("golive.chat.cantSend")
      : sendStatusLine(sendTargets, chatAuth, sendReady, t);
  const limit = sendMaxLength(sendTargets);
  if (!sendableSources.length && !draft && !unavailable)
    return compact ? (
      <p className="p-2 text-xs text-ink-muted">{t("golive.chat.cantSend")}</p>
    ) : null;
  return (
    <div
      className={compact ? "min-w-0 border-t border-border-soft p-2" : "mt-3"}
    >
      {replyTo && (
        <div className="mb-1.5 flex min-w-0 items-center gap-1.5 px-0.5 text-xs text-ink-muted">
          <Reply className="size-3.5 shrink-0 text-brass" />
          <span className="truncate">
            {t("chat.reply.to", {
              author: replyTo.author,
              source: replySource ? srcLabel(replySource) : replyTo.source,
            })}
          </span>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            title={t("chat.reply.cancel")}
            aria-label={t("chat.reply.cancel")}
            className="grid size-5 shrink-0 place-items-center rounded text-ink-faint hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {(sendableSources.length > 1 || unavailable) && (
          <Select
            className={compact ? "w-full" : "w-40 shrink-0"}
            aria-label={t("chat.send.target.aria")}
            disabled={!!replySource}
            value={replySource?.id ?? effectiveSendTo}
            options={[
              ...(unavailable
                ? [
                    {
                      value: effectiveSendTo,
                      label: t("chat.send.unavailable"),
                    },
                  ]
                : []),
              { value: "all", label: t("chat.send.target.all") },
              ...sendableSources.map((x) => ({
                value: x.id,
                label: srcLabel(x),
              })),
            ]}
            onChange={setSendTo}
          />
        )}
        <Input
          ref={composerRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (
              !e.nativeEvent.isComposing &&
              e.key === "Enter" &&
              !e.shiftKey
            ) {
              e.preventDefault();
              void doSend();
            } else if (e.key === "Escape" && replyTo) {
              e.preventDefault();
              setReplyTo(null);
            }
          }}
          placeholder={t("chat.send.placeholder")}
          aria-label={t("chat.send.placeholder")}
          maxLength={limit}
          disabled={sending}
          className="min-w-0 flex-1"
        />
        <Button
          variant="primary"
          loading={sending}
          aria-label={t("chat.send.button")}
          disabled={
            !draft.trim() ||
            sending ||
            !canSend ||
            (limit != null && draft.length > limit)
          }
          onClick={doSend}
          title={!canSend ? sendStatus : undefined}
        >
          {!sending && <Send className="size-4" />}{" "}
          {!compact && t("chat.send.button")}
        </Button>
      </div>
      <div role="status" className="mt-1 px-0.5 text-[11px] text-ink-faint">
        {(!compact || !canSend) && sendStatus}
        {limit != null && draft.length >= limit * 0.8 && (
          <span className="float-right font-bold tabular-nums">
            {draft.length}/{limit}
          </span>
        )}
      </div>
    </div>
  );
}
