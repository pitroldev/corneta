import { useSyncExternalStore } from "react";
import { subscribeVisibleChat, useChatStore } from "../../lib/store/chat";
import {
  memo,
  useState,
  useEffect,
  useRef,
  useMemo,
  type ComponentProps,
  type ReactNode,
} from "react";
import { MonitorPlay, X } from "lucide-react";
import { useAttention } from "../../lib/liveAttention";
import { AlertsFeed } from "../../components/AlertsFeed";
import { ChatFeed, classifyRegularMessage } from "../../components/ChatFeed";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast, useToasts } from "../../lib/toast";
import type { ChatMessage, ChatPlatform } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { PinnedAndPolls } from "./ChatSide";

// These wrappers own the high-frequency subscriptions, so a chat batch or an alert re-renders the
// feed instead of the whole chat screen or popout window.

export const LiveChatFeed = memo(function LiveChatFeed({
  searchable = false,
  onCloseSearch,
  platformFilter,
  className,
  ...props
}: Omit<
  ComponentProps<typeof ChatFeed>,
  "messages" | "allFilteredOut" | "highlightedId" | "onHighlight"
> & {
  /** Platforms to show; `null` shows everything and keeps the store's array identity. */
  searchable?: boolean;
  onCloseSearch?: () => void;
  platformFilter: Record<ChatPlatform, boolean> | null;
}) {
  const t = useT();
  const messages = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().chatMessages,
  );
  const highlighted = useStore((s) => s.highlightedMessage);
  const highlightMessage = useStore((s) => s.highlightMessage);
  const clearHighlight = useStore((s) => s.clearHighlight);

  useEffect(() => {
    if (!highlighted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        useToasts.getState().toasts.length
      )
        return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      void clearHighlight().catch((err) => toast.error(errMsg(err)));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [highlighted, clearHighlight]);

  const onHighlight = (message: ChatMessage) => {
    void highlightMessage(message).catch((err) => toast.error(errMsg(err)));
  };

  const input = useRef<HTMLInputElement>(null);
  const collapsible = !!onCloseSearch;
  useEffect(() => {
    if (searchable && collapsible) input.current?.focus();
  }, [searchable, collapsible]);
  const [query, setQuery] = useState("");
  const [cue, setCue] = useState<"mention" | "question" | null>(null);
  const shown = useMemo(() => {
    const term = searchable ? query.trim().toLocaleLowerCase() : "";
    if (!platformFilter && (!searchable || !cue) && !term) return messages;
    const filtered = messages.filter(
      (message) =>
        (!platformFilter || platformFilter[message.platform]) &&
        (!searchable ||
          !cue ||
          classifyRegularMessage(message, props.mentionHandles) === cue) &&
        (!term ||
          message.author.toLocaleLowerCase().includes(term) ||
          message.text.toLocaleLowerCase().includes(term)),
    );
    return filtered.length === messages.length ? messages : filtered;
  }, [messages, platformFilter, query, cue, searchable, props.mentionHandles]);
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      {searchable && (
        <div className="flex flex-wrap items-center gap-1 border-b border-border-soft p-1.5 text-xs">
          <input
            type="search"
            ref={input}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQuery("");
                setCue(null);
                onCloseSearch?.();
              }
            }}
            aria-label={t("chat.feed.search")}
            placeholder={t("chat.feed.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 min-w-0 flex-[1_1_8rem] rounded border border-border bg-surface-2 px-2"
          />
          {(["mention", "question"] as const).map((key) => (
            <button
              type="button"
              key={key}
              className="h-8 rounded px-2 font-semibold text-ink-muted hover:bg-surface-3 aria-pressed:bg-brass aria-pressed:text-brass-ink"
              aria-pressed={cue === key}
              onClick={() => setCue((value) => (key === value ? null : key))}
            >
              {t(
                key === "mention"
                  ? "chat.feed.mentions"
                  : "chat.feed.questions",
              )}
            </button>
          ))}
          {(cue || query || onCloseSearch) && (
            <button
              type="button"
              className="grid size-8 place-items-center"
              aria-label={t("chat.feed.clearSearch")}
              onClick={() => {
                setQuery("");
                setCue(null);
                onCloseSearch?.();
              }}
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}
      {highlighted && (
        <div
          role="status"
          className="flex shrink-0 items-center gap-2 border-b-2 border-brass/50 bg-brass/15 px-3 py-1.5 text-xs"
        >
          <MonitorPlay className="size-3.5 shrink-0 text-brass" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-ink">
            <strong className="font-bold">
              {t("chat.highlight.bar.label", { author: highlighted.author })}
            </strong>{" "}
            <span className="text-ink-muted">{highlighted.text}</span>
          </span>
          <button
            type="button"
            onClick={() =>
              void clearHighlight().catch((err) => toast.error(errMsg(err)))
            }
            className="inline-flex shrink-0 items-center gap-1 rounded bg-surface px-2 py-0.5 text-[11px] font-bold text-ink ring-1 ring-border transition-colors hover:bg-surface-2"
          >
            <X className="size-3" aria-hidden />
            {t("chat.highlight.bar.clear")}
          </button>
        </div>
      )}
      <PinnedAndPolls
        platformFilter={platformFilter}
        images={props.view.emotes}
      />
      <ChatFeed
        {...props}
        className="min-h-0 flex-1"
        messages={shown}
        allFilteredOut={messages.length > 0 && shown.length === 0}
        highlightedId={highlighted?.id ?? null}
        onHighlight={onHighlight}
      />
    </div>
  );
});

export function LiveAlertsFeed(
  props: Omit<ComponentProps<typeof AlertsFeed>, "alerts">,
) {
  const alerts = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().alerts,
  );
  const total = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().alertsReceived,
  );
  return <AlertsFeed {...props} alerts={alerts} total={total} />;
}

export function AlertCountLabel({
  children,
}: {
  children: (count: number) => ReactNode;
}) {
  const seen = useAttention((s) => s.seen);
  const count = useSyncExternalStore(
    subscribeVisibleChat,
    () =>
      useChatStore.getState().alerts.filter((item) => !seen.has(item.id))
        .length,
  );
  return <>{children(count)}</>;
}
