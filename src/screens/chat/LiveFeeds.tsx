import {
  memo,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";
import { MonitorPlay, Trash2, X } from "lucide-react";
import { AlertsFeed } from "../../components/AlertsFeed";
import { ChatFeed, classifyRegularMessage } from "../../components/ChatFeed";
import { IconButton } from "../../components/ui";
import { isAlertLine, lineMatches } from "../../lib/chatLines";
import { useT } from "../../lib/i18n";
import { useAttention } from "../../lib/liveAttention";
import { useStore } from "../../lib/store";
import { subscribeVisibleChat, useChatStore } from "../../lib/store/chat";
import { toast, useToasts } from "../../lib/toast";
import type { ChatMessage, ChatPlatform } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import { ChatSearchField, NO_SEARCH, type ChatSearch } from "./ChatSearch";
import { PinnedAndPolls } from "./ChatSide";
// Going live connects the chat, and this feed is on that screen long before the chat screen opens.
import "./connectedWith";
import { clearAlerts, mixedLines } from "./feedLines";

// These wrappers own the high-frequency subscriptions, so a chat batch or an alert re-renders the
// feed instead of the whole chat screen or popout window.

const onlyMessages = () => useChatStore.getState().chatMessages;

export const LiveChatFeed = memo(function LiveChatFeed({
  searchable = false,
  onCloseSearch,
  search = NO_SEARCH,
  withAlerts = false,
  pinnedAndPolls = true,
  platformFilter,
  className,
  ...props
}: Omit<
  ComponentProps<typeof ChatFeed>,
  "messages" | "allFilteredOut" | "highlightedId" | "onHighlight"
> & {
  /** Brings a search field of its own; `search` is what a field somewhere else looks for. */
  searchable?: boolean;
  onCloseSearch?: () => void;
  search?: ChatSearch;
  /** Puts the alerts in the middle of the messages. */
  withAlerts?: boolean;
  pinnedAndPolls?: boolean;
  /** Platforms to show; `null` shows everything and keeps the store's array identity. */
  platformFilter: Record<ChatPlatform, boolean> | null;
}) {
  const t = useT();
  const lines = useSyncExternalStore(
    subscribeVisibleChat,
    withAlerts ? mixedLines : onlyMessages,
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

  const [own, setOwn] = useState(NO_SEARCH);
  const { query, cue } = searchable ? own : search;
  const term = query.trim().toLocaleLowerCase();
  const { mentionHandles } = props;
  const shown = useMemo(() => {
    if (!platformFilter && !cue && !term) return lines;
    const isCue =
      cue &&
      ((message: ChatMessage) =>
        classifyRegularMessage(message, mentionHandles) === cue);
    const filtered = lines.filter(
      (line) =>
        // Hiding the chat of a platform must not hide who subscribed there.
        (!platformFilter ||
          isAlertLine(line) ||
          platformFilter[line.platform]) &&
        lineMatches(line, term, isCue),
    );
    return filtered.length === lines.length ? lines : filtered;
  }, [lines, platformFilter, term, cue, mentionHandles]);
  const nothingFound = (!!term || !!cue) && lines.length > 0;
  return (
    <div className={cn("@container/feed flex min-h-0 flex-col", className)}>
      {searchable && (
        <div className="flex shrink-0 items-center gap-1 border-b border-border-soft p-1.5">
          <ChatSearchField
            value={own}
            onChange={setOwn}
            onClose={onCloseSearch}
          />
        </div>
      )}
      {highlighted && (
        <div
          role="status"
          className="flex h-9 shrink-0 items-center gap-2 bg-brass/15 pr-1 pl-3 text-[13px]"
        >
          <MonitorPlay className="size-4 shrink-0 text-brass" aria-hidden />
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
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-sm px-2 text-xs font-bold text-ink hover:bg-brass/20"
          >
            <X className="size-3.5" aria-hidden />
            {t("chat.highlight.bar.clear")}
          </button>
        </div>
      )}
      {pinnedAndPolls && (
        <PinnedAndPolls
          platformFilter={platformFilter}
          images={props.view.emotes}
        />
      )}
      <ChatFeed
        {...props}
        // The browser's own anchoring moves the feed while the window changes size, and the feed takes that
        // for somebody scrolling away from the end.
        className="min-h-0 flex-1 [&>[role=log]]:[overflow-anchor:none]"
        messages={shown}
        allFilteredOut={lines.length > 0 && shown.length === 0}
        emptyTitle={
          nothingFound ? t("chat.search.none.title") : props.emptyTitle
        }
        emptyBody={nothingFound ? t("chat.search.none.body") : props.emptyBody}
        highlightedId={highlighted?.id ?? null}
        onHighlight={onHighlight}
      />
    </div>
  );
});

export function LiveAlertsFeed(
  props: Omit<ComponentProps<typeof AlertsFeed>, "alerts" | "total" | "action">,
) {
  const t = useT();
  const alerts = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().alerts,
  );
  const total = useSyncExternalStore(
    subscribeVisibleChat,
    () => useChatStore.getState().alertsReceived,
  );
  return (
    <AlertsFeed
      {...props}
      alerts={alerts}
      total={total}
      action={
        alerts.length > 0 && (
          <IconButton
            label={t("chat.alerts.clear.title")}
            onClick={() => clearAlerts(t)}
            className="size-8"
          >
            <Trash2 className="size-4" />
          </IconButton>
        )
      }
    />
  );
}

/** Alerts nobody has thanked or marked as seen. */
export function useFreshAlerts(): number {
  const seen = useAttention((s) => s.seen);
  return useSyncExternalStore(
    subscribeVisibleChat,
    () =>
      useChatStore.getState().alerts.filter((item) => !seen.has(item.id))
        .length,
  );
}
