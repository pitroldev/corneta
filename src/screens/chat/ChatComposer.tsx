import { useState, useRef, type RefObject } from "react";
import { ChevronRight, Loader2, LogIn, Send, Reply, X } from "lucide-react";
import { Select } from "../../components/Select";
import { Tooltip } from "../../components/Tooltip";
import { IconButton, PlatformGlyph } from "../../components/ui";
import { channelName } from "../../lib/chatPlatforms";
import {
  resolveSendTargets,
  srcLabel,
  sendMaxLength,
  sendStatusLine,
} from "../../lib/chatSend";
import { isComposing } from "../../lib/composing";
import { bold, useI18n } from "../../lib/i18n";
import { toast } from "../../lib/toast";
import { cn, errMsg } from "../../lib/utils";
import { useStore } from "../../lib/store";
import type { ChatMessage } from "../../lib/types";
import {
  ACCOUNT_PLATFORMS,
  chatProvider,
  type AccountPlatform,
} from "../../platforms";

export function ChatComposer({
  compact = false,
  replyTo = null,
  onReply,
  inputRef,
  onSignIn,
}: {
  compact?: boolean;
  replyTo?: ChatMessage | null;
  onReply?: (m: ChatMessage | null) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Where the accounts sign in, offered while none of them can write. */
  onSignIn?: () => void;
}) {
  const { t, fmt } = useI18n();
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
  const replySource = replyTo
    ? sources.find(
        (x) =>
          x.platform === replyTo.platform && srcLabel(x) === replyTo.source,
      )
    : undefined;
  const {
    sendable: sendableSources,
    effectiveSendTo,
    targets: sendTargets,
    canSend: ready,
  } = resolveSendTargets(
    sources,
    replySource?.id ?? sendTo,
    sendReady,
    chatAuth,
  );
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
  const blocked = sendTargets.filter(
    (x) => !resolveSendTargets(sources, x.id, sendReady, chatAuth).canSend,
  );
  const problem = unavailable
    ? t("chat.disabled")
    : invalidReply
      ? t("golive.chat.cantSend")
      : sendStatusLine(blocked, chatAuth, sendReady, t);
  const limit = sendMaxLength(sendTargets);
  const over = limit != null && draft.length > limit;
  if (!sendableSources.length && !draft && !unavailable && !replyTo) {
    // Some platforms have no account to write with.
    const needsAccount = sources.some(
      (x) => x.enabled && x.value.trim() && chatProvider(x.platform)?.account,
    );
    if (!needsAccount) return null;
    if (onSignIn)
      return (
        <div className={compact ? "p-2 pt-1" : "p-2.5 pt-1.5"}>
          <button
            type="button"
            onClick={onSignIn}
            className="flex min-h-11 w-full items-center gap-2 rounded-md bg-surface-2 px-3 py-1.5 text-left text-sm text-ink-muted transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <LogIn className="size-4 shrink-0 text-brass" aria-hidden />
            <span className="min-w-0 flex-1">
              {bold(t, "chat.login.prompt")}
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </button>
        </div>
      );
    return compact ? (
      <p className="p-2 text-xs text-ink-muted">{t("golive.chat.cantSend")}</p>
    ) : null;
  }
  const placeholder = t(
    compact ? "chat.send.placeholder.short" : "chat.send.placeholder",
  );
  return (
    <div className={cn("min-w-0", compact ? "p-2 pt-1" : "p-2.5 pt-1.5")}>
      {replyTo && (
        <div className="mb-1 flex min-w-0 items-center gap-1.5 pl-1 text-xs text-ink-muted">
          <Reply className="size-3.5 shrink-0 text-brass" aria-hidden />
          <span className="min-w-0 flex-1 wrap-anywhere">
            {t("chat.reply.to", {
              author: replyTo.author,
              source: replySource ? srcLabel(replySource) : replyTo.source,
            })}
          </span>
          <IconButton
            label={t("chat.reply.cancel")}
            onClick={() => setReplyTo(null)}
            className="size-8"
          >
            <X className="size-3.5" />
          </IconButton>
        </div>
      )}
      <div className="flex min-w-0 items-center gap-1.5 rounded-md border-2 border-border bg-surface-2 p-1 transition-colors focus-within:border-brass">
        {!replyTo &&
          (sendableSources.length > 1 || unavailable ? (
            <Select
              className={cn(
                "h-9 w-auto max-w-[45%] shrink-0 gap-1.5 rounded-sm border-0 bg-surface-3 px-2.5 text-[13px] font-bold [&>span:first-child]:truncate",
                unavailable && "text-bad",
              )}
              aria-label={t("chat.send.target.aria")}
              disabled={sending}
              value={effectiveSendTo}
              options={[
                ...(unavailable
                  ? [
                      {
                        value: effectiveSendTo,
                        label: t("chat.send.unavailable"),
                      },
                    ]
                  : []),
                {
                  value: "all",
                  label: t("chat.send.every", { n: sendableSources.length }),
                },
                ...sendableSources.map((x) => ({
                  value: x.id,
                  label: channelName(x, sendableSources),
                })),
              ]}
              onChange={(id) => {
                setSendTo(id);
                requestAnimationFrame(() => composerRef.current?.focus());
              }}
            />
          ) : sendableSources[0] ? (
            <Tooltip content={srcLabel(sendableSources[0])}>
              <span
                role="img"
                aria-label={srcLabel(sendableSources[0])}
                className="ml-1.5 shrink-0"
              >
                <PlatformGlyph id={sendableSources[0].platform} size={20} />
              </span>
            </Tooltip>
          ) : null)}
        <input
          ref={composerRef}
          spellCheck
          value={draft}
          onChange={(e) => {
            // A single visible channel is an implicit choice even if another connects mid-draft.
            if (
              !draft &&
              !replyTo &&
              sendTo === "all" &&
              sendableSources.length === 1
            )
              setSendTo(sendableSources[0].id);
            setDraft(e.target.value);
          }}
          onKeyDown={(e) => {
            if (isComposing(e.nativeEvent)) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void doSend();
            } else if (e.key === "Escape" && replyTo) {
              e.preventDefault();
              setReplyTo(null);
            }
          }}
          placeholder={placeholder}
          aria-label={t("chat.send.placeholder")}
          maxLength={limit}
          // A disabled field would lose the focus with every message sent.
          readOnly={sending}
          className="h-9 min-w-0 flex-1 bg-transparent px-1.5 text-sm text-ink outline-none! first:pl-2.5 placeholder:text-ink-faint read-only:opacity-50"
        />
        {limit != null && draft.length >= limit * 0.8 && (
          <span
            role="status"
            className={cn(
              "shrink-0 text-xs font-bold tabular-nums",
              over ? "text-bad" : "text-ink-faint",
            )}
          >
            {fmt.num(draft.length)}/{fmt.num(limit)}
          </span>
        )}
        <Tooltip content={(!canSend && problem) || t("chat.send.button")}>
          <button
            type="button"
            aria-label={t("chat.send.button")}
            aria-busy={sending || undefined}
            data-on-brass={draft.trim() && canSend ? "" : undefined}
            disabled={!draft.trim() || sending || !canSend || over}
            onClick={() => void doSend()}
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-sm transition-colors disabled:cursor-not-allowed",
              draft.trim() && canSend && !over
                ? "bg-brass text-brass-ink hover:bg-brass-strong"
                : "text-ink-faint",
            )}
          >
            {sending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Send className="size-4" aria-hidden />
            )}
          </button>
        </Tooltip>
      </div>
      {problem && (draft || unavailable || invalidReply) && (
        <p role="status" className="mt-1 px-1 text-xs text-ink-muted">
          {problem}
        </p>
      )}
    </div>
  );
}
