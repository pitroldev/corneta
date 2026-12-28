import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CHAT_PLATFORMS } from "../platforms";
import { elementScroll, useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown,
  Ban,
  Clock,
  CornerDownRight,
  MessageSquare,
  MonitorPlay,
  Reply,
  Repeat2,
  Shield,
  X,
  Trash2,
} from "lucide-react";
import { useStore } from "../lib/store";
import { cn, readableInk } from "../lib/utils";
import { isAlertLine, type FeedLine } from "../lib/chatLines";
import type { ChatBadge, ChatHighlight, ChatMessage } from "../lib/types";
import { Modal } from "./Modal";
import { useConfirm } from "../lib/useConfirm";
import { useT, useI18n, type MessageKey } from "../lib/i18n";
import { PlatformGlyph } from "./ui";
import { AHEAD, AlertLine } from "./AlertLine";
import { ChatFragments } from "./ChatFragments";
import { pruneChatMeasurements } from "../lib/chatMeasurements";

export interface ChatView {
  emotes: boolean;
  badges: boolean;
  platform: boolean;
  source: boolean;
  timestamps: boolean;
  /** Feed font size in pixels. */
  fontSize: number;
}

/** Height of a row that was never measured, in pixels. */
function estimatedHeight(
  line: FeedLine,
  view: ChatView,
  alertFontSize: number,
): number {
  if (isAlertLine(line)) return Math.ceil(2.75 * alertFontSize) + 12;
  return view.emotes &&
    line.fragments?.some(
      (f) => f.kind === "gif" || f.kind === "sticker" || f.giant,
    )
    ? 120
    : Math.max(30, Math.ceil(1.4 * view.fontSize) + 10);
}

export const ChatFeed = memo(function ChatFeed({
  messages,
  view,
  alertFontSize = 14,
  connected,
  allFilteredOut,
  className,
  emptyTitle,
  emptyBody,
  "aria-label": ariaLabel,
  onFontSize,
  modLevel,
  onModerate,
  canReply,
  onReply,
  highlightedId,
  onHighlight,
  mentionHandles,
  disconnectedHint,
  emptyAction,
}: {
  messages: readonly FeedLine[];
  view: ChatView;
  /** Font size of the alerts among the messages, in pixels. */
  alertFontSize?: number;
  connected: boolean;
  /** Messages exist, but the active filter hides them all. */
  allFilteredOut?: boolean;
  className?: string;
  emptyTitle?: string;
  emptyBody?: string;
  "aria-label"?: string;
  disconnectedHint?: string;
  emptyAction?: ReactNode;
  /** Ctrl+wheel adjusts font size within 8–44 px. */
  onFontSize?: (next: number) => void;
  modLevel?: (m: ChatMessage) => "full" | "delete" | "none";
  onModerate?: (m: ChatMessage, action: string) => void;
  canReply?: (m: ChatMessage) => boolean;
  onReply?: (m: ChatMessage) => void;
  /** Message ID currently highlighted on the OBS overlay. */
  highlightedId?: string | null;
  onHighlight?: (m: ChatMessage) => void;
  /** Broadcaster channel handles used to subtly highlight direct @mentions. */
  mentionHandles?: readonly string[];
}) {
  const { t, tp } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  // Where the feed last put itself; a scroll event from any other place is somebody's.
  const placed = useRef<number | null>(null);
  const place = (top: number) => {
    const el = ref.current!;
    el.scrollTop = top;
    placed.current = el.scrollTop;
  };
  const [aiming, setModerating] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(idle.current), []);
  function aim(target: EventTarget) {
    clearTimeout(idle.current);
    const el = target as HTMLElement;
    if (el.closest("[data-moderation]")) {
      setModerating(true);
      return;
    }
    if (!el.closest("[data-chat-row]")) {
      setModerating(false);
      return;
    }
    setModerating(true);
    // Resume following when the pointer is parked over text, but never over an action.
    idle.current = setTimeout(() => {
      if (!ref.current?.querySelector("[data-moderation]:focus-within"))
        setModerating(false);
    }, 1800);
  }
  const [selection, select] = useState<string | null>(null);
  const chosen = selection
    ? messages.find(
        (item): item is ChatMessage =>
          item.id === selection && !isAlertLine(item) && !item.deleted,
      )
    : undefined;
  const moderating = aiming || !!chosen;
  const [pausedAt, setPausedAt] = useState<string>();
  const [paused, setPaused] = useState(false);
  const onFontSizeRef = useRef(onFontSize);
  const modLevelRef = useRef(modLevel);
  const onModerateRef = useRef(onModerate);
  const canReplyRef = useRef(canReply);
  const onReplyRef = useRef(onReply);
  const onHighlightRef = useRef(onHighlight);
  onFontSizeRef.current = onFontSize;
  modLevelRef.current = modLevel;
  onModerateRef.current = onModerate;
  canReplyRef.current = canReply;
  onReplyRef.current = onReply;
  onHighlightRef.current = onHighlight;
  // Stable indirections preserve memoized rows without capturing stale callbacks.
  const stableModLevel = useRef(
    (m: ChatMessage) => modLevelRef.current?.(m) ?? "none",
  ).current;
  const stableModerate = useRef((m: ChatMessage, action: string) =>
    onModerateRef.current?.(m, action),
  ).current;
  const stableCanReply = useRef(
    (m: ChatMessage) => canReplyRef.current?.(m) ?? false,
  ).current;
  const stableReply = useRef((m: ChatMessage) =>
    onReplyRef.current?.(m),
  ).current;
  const stableHighlight = useRef((m: ChatMessage) =>
    onHighlightRef.current?.(m),
  ).current;
  const fontResizeEnabled = onFontSize !== undefined;

  const virt = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: messages.length,
    getScrollElement: () => ref.current,
    estimateSize: (i) => estimatedHeight(messages[i], view, alertFontSize),
    overscan: 6,
    getItemKey: (i) => messages[i].id,
    scrollToFn: (...write) => {
      elementScroll(...write);
      placed.current = ref.current?.scrollTop ?? null;
    },
    // A scroll correction inside the ResizeObserver callback re-renders with flushSync and makes
    // Chromium raise "ResizeObserver loop completed with undelivered notifications".
    useAnimationFrameWithResizeObserver: true,
  });
  // A row measured above the fold must not move a feed that follows its end: the effects below place it.
  virt.shouldAdjustScrollPositionOnItemSizeChange =
    paused || moderating ? undefined : () => false;
  useLayoutEffect(() => {
    virt.measure();
    // Rebuild estimates before resizeItem compares unchanged rows with the old layout.
    virt.getTotalSize();
    for (const row of virt.elementsCache.values()) {
      const height = row.offsetHeight;
      if (height) virt.resizeItem(virt.indexFromElement(row), height);
    }
  }, [
    virt,
    alertFontSize,
    view.fontSize,
    view.emotes,
    view.badges,
    view.platform,
    view.source,
    view.timestamps,
  ]);
  const totalSize = virt.getTotalSize();

  useLayoutEffect(() => {
    if (!moderating && stick.current && ref.current)
      place(ref.current.scrollHeight);
  }, [totalSize, moderating, messages]);

  // A feed that gets shorter keeps its scroll position, which leaves the newest messages out of sight.
  useEffect(() => {
    const el = ref.current;
    if (!el || moderating) return;
    const observer = new ResizeObserver(() => {
      if (stick.current) place(el.scrollHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [moderating]);

  // Translated virtual rows bypass native scroll anchoring; compensate for evicted rows before paint.
  const prevMsgs = useRef(messages);
  useLayoutEffect(() => {
    const prev = prevMsgs.current;
    prevMsgs.current = messages;
    const el = ref.current;
    if ((!moderating && stick.current) || !el || prev === messages) return;
    const firstId = messages[0]?.id;
    if (!firstId || prev.length === 0 || prev[0].id === firstId) return;
    // Only prefix eviction preserves the anchor; a replaced list has no shared position.
    const cut = prev.findIndex((m) => m.id === firstId);
    if (cut <= 0) return;
    // The heights they were laid out with; measured ones remain available until pruning.
    const removed = prev
      .slice(0, cut)
      .reduce(
        (sum, line) =>
          sum +
          (virt.itemSizeCache.get(line.id) ??
            estimatedHeight(line, view, alertFontSize)),
        0,
      );
    place(Math.max(0, el.scrollTop - removed));
  }, [moderating, messages, virt, view, alertFontSize]);

  // Must follow anchor compensation, which still needs the evicted rows.
  useLayoutEffect(() => {
    if (virt.itemSizeCache.size > messages.length + 32)
      pruneChatMeasurements(virt.itemSizeCache, messages);
  }, [messages, virt]);

  // A non-passive listener is required to cancel browser zoom.
  useEffect(() => {
    const el = ref.current;
    if (!el || !fontResizeEnabled) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const next = Math.min(
        44,
        Math.max(8, view.fontSize + (e.deltaY < 0 ? 1 : -1)),
      );
      if (next !== view.fontSize) onFontSizeRef.current?.(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [fontResizeEnabled, view.fontSize]);

  const onScroll = () => {
    const el = ref.current;
    if (!el || el.scrollTop === placed.current) return;
    placed.current = null;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    if (!atBottom && stick.current)
      setPausedAt(messages[messages.length - 1]?.id);
    stick.current = atBottom;
    setPaused(!atBottom);
  };

  const jumpToBottom = () => {
    stick.current = true;
    setPaused(false);
    if (ref.current) place(ref.current.scrollHeight);
  };

  return (
    <div className={cn("relative min-h-0", className)}>
      <div
        ref={ref}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        onPointerMove={(e) => aim(e.target)}
        onPointerLeave={() => {
          clearTimeout(idle.current);
          setModerating(
            !!ref.current?.querySelector("[data-moderation]:focus-within"),
          );
        }}
        onFocus={(e) =>
          setModerating(
            !!(e.target as HTMLElement).closest("[data-moderation]"),
          )
        }
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setModerating(false);
        }}
        aria-label={ariaLabel}
        onScroll={onScroll}
        style={{ fontSize: view.fontSize }}
        className="h-full overflow-y-auto py-2 [scrollbar-gutter:stable]"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
            <ChatFunnel />
            <div className="font-display text-lg font-bold">
              {emptyTitle ??
                (allFilteredOut
                  ? t("chat.feed.empty.filtered.title")
                  : connected
                    ? t("chat.feed.empty.waiting.title")
                    : t("chat.feed.empty.disconnected.title"))}
            </div>
            <div className="max-w-sm text-sm text-ink-muted">
              {emptyBody ??
                (allFilteredOut
                  ? t("chat.feed.empty.filtered.body")
                  : connected
                    ? t("chat.feed.empty.waiting.body")
                    : (disconnectedHint ??
                      t("chat.feed.empty.disconnected.body")))}
            </div>
            {!connected && !allFilteredOut && emptyAction}
          </div>
        ) : (
          <div
            style={{
              height: virt.getTotalSize(),
              position: "relative",
              width: "100%",
            }}
          >
            {virt.getVirtualItems().map((vi) => {
              const line = messages[vi.index];
              const isHighlighted =
                !!highlightedId && line.id === highlightedId;
              return (
                <div
                  key={vi.key}
                  data-index={vi.index}
                  // The actions of a one-line message are taller than it is.
                  className={cn(
                    "[contain:layout_style_paint] focus-within:z-1 focus-within:[contain:layout_style] hover:z-1 hover:[contain:layout_style]",
                    isHighlighted && "z-1 [contain:layout_style]",
                  )}
                  ref={virt.measureElement}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${vi.start}px)`,
                  }}
                >
                  {isAlertLine(line) ? (
                    <div style={{ fontSize: alertFontSize }}>
                      <AlertLine
                        alert={line.alert}
                        timestamps={view.timestamps}
                      />
                    </div>
                  ) : (
                    <MsgRow
                      onMenu={select}
                      m={line}
                      view={view}
                      modLevel={stableModLevel}
                      onModerate={stableModerate}
                      canReply={onReply ? stableCanReply : undefined}
                      onReply={stableReply}
                      isHighlighted={isHighlighted}
                      onHighlight={onHighlight ? stableHighlight : undefined}
                      mentionHandles={mentionHandles}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {chosen && (
        <MessageActions
          key={chosen.id}
          item={chosen}
          level={modLevel?.(chosen) ?? "none"}
          moderate={onModerate}
          highlight={onHighlight}
          pinned={chosen.id === highlightedId}
          close={() => {
            select(null);
            setModerating(false);
          }}
        />
      )}
      {moderating && (
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-surface-3 px-2 py-1 text-xs">
          {t("chat.mod.paused")}
        </span>
      )}
      {paused && !moderating && messages.length > 0 && (
        <button
          onClick={jumpToBottom}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-md border-2 border-brass-ink bg-brass px-3 py-1 text-xs font-extrabold text-brass-ink pop-brass transition-transform hover:scale-105"
        >
          <ArrowDown className="size-3.5" strokeWidth={2.6} />
          {t("chat.feed.follow")}{" "}
          {pausedAt && pausedAt !== messages[messages.length - 1]?.id
            ? tp(
                "chat.feed.new",
                messages.length -
                  1 -
                  messages.findIndex((m) => m.id === pausedAt),
              )
            : null}
        </button>
      )}
    </div>
  );
});

interface MsgRowProps {
  onMenu: (id: string) => void;
  m: ChatMessage;
  view: ChatView;
  modLevel?: (m: ChatMessage) => "full" | "delete" | "none";
  onModerate?: (m: ChatMessage, action: string) => void;
  canReply?: (m: ChatMessage) => boolean;
  onReply?: (m: ChatMessage) => void;
  isHighlighted?: boolean;
  onHighlight?: (m: ChatMessage) => void;
  mentionHandles?: readonly string[];
}

export function classifyRegularMessage(
  m: ChatMessage,
  handles?: readonly string[],
): "mention" | "question" | null {
  if (m.own || m.highlight || m.action) return null;
  const text = m.fragments
    .map((f) =>
      f.kind === "text" || f.kind === "mention" ? (f.text ?? "") : "",
    )
    .join("")
    .trim();
  if (!text) return null;
  if (handles && handles.length > 0) {
    const lower = text.toLowerCase();
    for (const h of handles) {
      if (h.length >= 2 && lower.includes(`@${h}`)) return "mention";
    }
  }
  if (text.length >= 8 && text.endsWith("?") && !text.includes("http")) {
    return "question";
  }
  return null;
}

const ROW =
  "border-l-[3px] border-l-transparent py-1.25 pr-2 pl-3 leading-snug";

const MsgRow = memo(function MsgRow({
  onMenu,
  m,
  view,
  modLevel,
  onModerate,
  canReply,
  onReply,
  isHighlighted,
  onHighlight,
  mentionHandles,
}: MsgRowProps) {
  const light = useStore((state) => state.config?.settings.theme === "light");
  const { t, fmt } = useI18n();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  if (m.deleted) {
    return (
      <div className={cn(ROW, "flex flex-wrap items-center gap-1.5")}>
        <span className="shrink-0 rounded-sm bg-bad/15 px-1 text-[9px] font-extrabold uppercase leading-4 text-bad">
          {t("chat.feed.deleted.stamp")}
        </span>
        <span
          className="font-bold line-through opacity-60"
          style={m.color ? { color: readableInk(m.color, light) } : undefined}
        >
          {m.author}
        </span>
        <span className="text-ink-faint line-through opacity-60">
          {t("chat.feed.deleted.body")}
        </span>
      </div>
    );
  }
  if (m.system) {
    return (
      <div
        className={cn(
          ROW,
          "wrap-anywhere",
          m.highlight === "error" ? "text-warn" : "text-ink-faint",
        )}
      >
        <span className="whitespace-nowrap">
          {view.platform && (
            <span className={AHEAD}>
              <PlatformGlyph id={m.platform} size={13} />
            </span>
          )}
          <span className="text-[0.92em] whitespace-normal">
            <ChatFragments fragments={m.fragments} images={view.emotes} />
          </span>
        </span>
      </div>
    );
  }
  const accent =
    m.accent ?? (m.highlight ? HIGHLIGHT_ACCENT[m.highlight] : undefined);
  const cue = classifyRegularMessage(m, mentionHandles);
  return (
    <div
      data-chat-row={onModerate || onReply ? "" : undefined}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
      className={cn(
        ROW,
        "group relative hover:bg-surface-2",
        isHighlighted && "border-l-brass bg-brass/15",
        !isHighlighted && m.highlight && "bg-surface-2/60",
        !isHighlighted &&
          !m.highlight &&
          cue === "mention" &&
          "border-l-brass bg-brass/10",
        !isHighlighted &&
          !m.highlight &&
          cue === "question" &&
          "border-l-info bg-info/8",
      )}
      style={!isHighlighted && accent ? { borderLeftColor: accent } : undefined}
    >
      {(m.highlight || m.reply) && (
        <div className="mb-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.78em] text-ink-faint">
          {m.highlight && (
            <span
              className="max-w-full truncate font-bold uppercase tracking-wide"
              style={accent ? { color: readableInk(accent, light) } : undefined}
            >
              {t(`chat.feed.highlight.${m.highlight}` as MessageKey)}
              {m.note ? ` · ${m.note}` : ""}
            </span>
          )}
          {m.reply && (
            <span className="flex max-w-full min-w-0 items-center gap-1">
              <CornerDownRight className="size-3 shrink-0" />
              <span className="max-w-[60%] shrink-0 truncate">
                {t("chat.feed.reply", { author: m.reply.author })}:
              </span>
              <span className="truncate italic">{m.reply.text}</span>
            </span>
          )}
        </div>
      )}
      <div className="wrap-anywhere">
        {/* If a break could come between them, an endless word would leave the icons alone on a line. */}
        <span className="whitespace-nowrap">
          <span className={AHEAD}>
            {view.timestamps && (
              <span className="text-[10px] tabular-nums text-ink-faint">
                {fmt.time(m.ts)}
              </span>
            )}
            {view.platform && <PlatformGlyph id={m.platform} size={15} />}
            {view.source && m.source && (
              <span
                className="max-w-40 min-w-0 truncate rounded bg-surface-3 px-1 text-[9px] font-bold uppercase leading-4 text-ink-faint"
                title={m.source}
              >
                {m.source}
              </span>
            )}
            {view.badges && m.badges.map((b, i) => <Badge key={i} b={b} />)}
            {m.shared && (
              <span
                className="text-ink-faint"
                title={t("chat.feed.shared")}
                aria-label={t("chat.feed.shared")}
              >
                <Repeat2 className="size-3.5" />
              </span>
            )}
          </span>
          <bdi
            className="mr-0.5 font-bold whitespace-normal"
            style={m.color ? { color: readableInk(m.color, light) } : undefined}
          >
            {m.author}
          </bdi>
        </span>{" "}
        <bdi
          className={m.action ? "italic" : cue ? "text-ink" : "text-ink-muted"}
          style={
            m.action && m.color
              ? { color: readableInk(m.color, light) }
              : undefined
          }
        >
          <ChatFragments fragments={m.fragments} images={view.emotes} />
        </bdi>
      </div>
      {(onModerate || onReply || onHighlight) && (
        <button
          type="button"
          data-moderation
          aria-label={t("chat.mod.controls", { author: m.author })}
          className="sr-only focus:not-sr-only focus:absolute focus:right-1 focus:top-0"
          onClick={() => setFocus(true)}
        />
      )}
      {(hover || focus || isHighlighted) && (
        <ModButtons
          onMenu={onMenu}
          m={m}
          modLevel={modLevel}
          onModerate={onModerate}
          canReply={canReply}
          onReply={onReply}
          isHighlighted={isHighlighted}
          onHighlight={onHighlight}
        />
      )}
    </div>
  );
}, areRowPropsEqual);

/** Default accents per highlight; announcements bring their own color. */
const HIGHLIGHT_ACCENT: Partial<Record<ChatHighlight, string>> = {
  first: "#3ccf8e",
  returning: "#5aa7ff",
  highlighted: "#bd73ff",
  redeemed: "#ffb323",
  announcement: "#9146ff",
  effect: "#ff7ad9",
  pinned: "#ffb323",
  paid: "#ffb323",
  celebration: "#53fc18",
};

function Badge({ b }: { b: ChatBadge }) {
  if (b.url)
    return (
      <img
        decoding="async"
        src={b.url}
        alt={b.title ?? b.label}
        title={b.title ?? b.label}
        loading="lazy"
        className="size-4 shrink-0 rounded-[3px] object-contain"
      />
    );
  if (!b.label) return null;
  return (
    <span
      title={b.title}
      className={cn(
        "shrink-0 rounded px-1 text-[9px] font-extrabold uppercase leading-4",
        badgeColor(b.kind),
      )}
    >
      {b.label}
    </span>
  );
}

function areRowPropsEqual(prev: MsgRowProps, next: MsgRowProps) {
  return (
    prev.m === next.m &&
    prev.view.emotes === next.view.emotes &&
    prev.view.badges === next.view.badges &&
    prev.view.platform === next.view.platform &&
    prev.view.source === next.view.source &&
    prev.view.timestamps === next.view.timestamps &&
    prev.modLevel === next.modLevel &&
    prev.onModerate === next.onModerate &&
    prev.canReply === next.canReply &&
    prev.onReply === next.onReply &&
    prev.isHighlighted === next.isHighlighted &&
    prev.onHighlight === next.onHighlight &&
    prev.mentionHandles === next.mentionHandles
  );
}

/** Keep moderation controls mounted so keyboard users can reach them even before hover. */
function ModButtons({
  onMenu,
  m,
  modLevel,
  onModerate,
  canReply,
  onReply,
  isHighlighted,
  onHighlight,
}: {
  onMenu: (id: string) => void;
  m: ChatMessage;
  modLevel?: (m: ChatMessage) => "full" | "delete" | "none";
  onModerate?: (m: ChatMessage, action: string) => void;
  canReply?: (m: ChatMessage) => boolean;
  onReply?: (m: ChatMessage) => void;
  isHighlighted?: boolean;
  onHighlight?: (m: ChatMessage) => void;
}) {
  const t = useT();
  const lvl = onModerate && modLevel ? modLevel(m) : "none";
  const reply = !!onReply && !!canReply?.(m);
  const more = lvl !== "none" || !!onHighlight;
  if (!reply && !more) return null;
  const btn =
    "grid size-8 place-items-center rounded text-ink-muted hover:bg-surface-3 hover:text-brass-text";
  return (
    <div
      data-moderation
      className="absolute right-1 -top-0.5 flex gap-0.5 rounded-md border border-border bg-surface"
    >
      {reply && (
        <button
          className={btn}
          onClick={() => onReply?.(m)}
          title={t("chat.reply.action")}
          aria-label={t("chat.reply.action")}
        >
          <Reply className="size-4" />
        </button>
      )}
      {more && (
        <button
          aria-haspopup="dialog"
          className={cn(btn, isHighlighted && "text-brass-text")}
          onClick={() => onMenu(m.id)}
          title={t(lvl === "none" ? "chat.mod.more" : "chat.mod.manage")}
          aria-label={t("chat.mod.controls", { author: m.author })}
        >
          <Shield className="size-4" />
        </button>
      )}
    </div>
  );
}
function MessageActions({
  item,
  level,
  moderate,
  highlight,
  pinned,
  close,
}: {
  item: ChatMessage;
  level: "full" | "delete" | "none";
  moderate?: MsgRowProps["onModerate"];
  highlight?: MsgRowProps["onHighlight"];
  pinned: boolean;
  close: () => void;
}) {
  const t = useT();
  const [armed, setArmed] = useState<string>();
  const step = useConfirm(4500, { minDelayMs: 350 });
  const dismiss = useRef<HTMLButtonElement>(null);
  const label = t("chat.mod.controls", { author: item.author });
  const actions =
    level === "full"
      ? (["delete", "timeout", "ban"] as const)
      : level === "delete"
        ? (["delete"] as const)
        : [];
  return (
    <Modal
      title={label}
      onClose={close}
      initialFocusRef={dismiss}
      className="w-[calc(100%-1.5rem)] max-w-sm [&>div]:flex [&>div]:flex-col overflow-y-auto rounded-xl border border-border bg-surface p-3"
    >
      <div className="flex items-center gap-2">
        <PlatformGlyph id={item.platform} size={18} />
        <div className="min-w-0 flex-1">
          <strong className="block wrap-anywhere">{item.author}</strong>
          <div className="wrap-anywhere text-xs text-ink-muted">
            {item.source}
          </div>
        </div>
        <button
          ref={dismiss}
          aria-label={t("chat.mod.close")}
          className="grid size-9 place-items-center rounded hover:bg-surface-3"
          onClick={close}
        >
          <X className="size-4" />
        </button>
      </div>
      <p className="my-2 line-clamp-3 text-sm wrap-anywhere text-ink-muted">
        {item.text}
      </p>
      {actions.map((action) => {
        const Icon =
          action === "delete" ? Trash2 : action === "timeout" ? Clock : Ban;
        const confirm = step.armed && armed === action;
        return (
          <button
            key={action}
            type="button"
            className={cn(
              "flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-bold hover:bg-surface-3",
              confirm ? "bg-bad/15 text-bad" : "text-ink",
            )}
            onClick={() => {
              if (!confirm) {
                step.disarm();
                setArmed(action);
                step.confirm();
                return;
              }
              if (step.confirm()) {
                moderate?.(item, action);
                close();
              }
            }}
          >
            <Icon className="size-4 shrink-0" />
            {confirm
              ? t("chat.mod.confirmAction", {
                  action: t(`chat.mod.action.${action}`),
                })
              : t(`chat.mod.action.${action}`)}
          </button>
        );
      })}
      {highlight && (
        <button
          className="mt-2 flex min-h-10 items-center gap-2 border-t border-border px-3 text-sm text-brass-text"
          onClick={() => {
            highlight(item);
            close();
          }}
        >
          <MonitorPlay className="size-4" />
          {t(
            pinned
              ? "chat.highlight.action.clear"
              : "chat.highlight.action.show",
          )}
        </button>
      )}
    </Modal>
  );
}

function ChatFunnel() {
  return (
    <div className="flex items-center gap-1" aria-hidden>
      <div className="flex flex-col gap-1.5">
        {CHAT_PLATFORMS.map((p) => (
          <PlatformGlyph key={p} id={p} size={20} />
        ))}
      </div>
      <svg
        viewBox="0 0 44 84"
        className="h-[5.25rem] w-11 text-brass"
        fill="none"
        aria-hidden
      >
        <g
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 9 C25 9 20 42 36 42" />
          <path d="M4 31 C23 31 22 42 36 42" />
          <path d="M4 53 C23 53 22 42 36 42" />
          <path d="M4 75 C25 75 20 42 36 42" />
          <path d="M29 36 L37 42 L29 48" />
        </g>
      </svg>
      <div className="grid size-11 place-items-center rounded-md bg-brass-ink text-brass pop">
        <MessageSquare className="size-5" />
      </div>
    </div>
  );
}

function badgeColor(kind: string): string {
  switch (kind) {
    case "broadcaster":
      return "bg-tomato text-night";
    case "moderator":
      return "bg-[#15803d] text-white";
    case "vip":
      return "bg-[#a21caf] text-white";
    case "subscriber":
      return "bg-brass text-brass-ink";
    case "staff":
    case "partner":
      return "bg-[#2563eb] text-white";
    default:
      return "bg-surface-3 text-ink-muted";
  }
}
