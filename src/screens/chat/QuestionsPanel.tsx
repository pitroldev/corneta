import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Check,
  ChevronDown,
  Crown,
  Headphones,
  Pin,
  PinOff,
  Split,
  Users,
  X,
} from "lucide-react";
import { Button, PlatformGlyph } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { subscribeVisibleChat } from "../../lib/store/chat";
import {
  groupQuestions,
  isMember,
  type PlatformFilter,
  type Question,
  type QuestionGroup,
} from "../../lib/chatQuestions";
import { cn } from "../../lib/utils";
import { QuestionAudio, VoiceSettings } from "./QuestionAudio";
import { act, messages, useQuestions } from "./questionSession";

function subscribe(listener: () => void) {
  let tick: ReturnType<typeof setTimeout> | undefined;
  const off = subscribeVisibleChat(() => {
    tick ??= setTimeout(() => {
      tick = undefined;
      listener();
    }, 300);
  });
  return () => {
    clearTimeout(tick);
    off();
  };
}

function Actions({ item }: { item: Question }) {
  const { t } = useI18n();
  const { id } = item.message;
  const pinned = useStore((s) => s.highlightedMessage?.id === id);
  const enabled = useQuestions((s) => s.listening.enabled);
  const active = useQuestions((s) => s.listening.current?.key === item.key);
  return (
    <>
      <Button
        size="sm"
        variant={pinned ? "primary" : "ghost"}
        aria-pressed={pinned}
        title={t(pinned ? "questions.unpin" : "questions.pin")}
        className="size-9 shrink-0 px-0"
        onClick={() => act({ type: "highlight", id })}
      >
        {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
      </Button>
      {enabled && (
        <Button
          size="sm"
          variant="ghost"
          title={t(active ? "questions.playing" : "questions.hear")}
          className={cn("size-9 shrink-0 px-0", active && "text-brass-text")}
          disabled={active}
          onClick={() => act({ type: "hear", id })}
        >
          <Headphones className="size-4" />
        </Button>
      )}
    </>
  );
}

function Originals({ items }: { items: Question[] }) {
  const { t, fmt } = useI18n();
  const split = useQuestions((s) => s.separated);
  return (
    <ul className="mt-2 divide-y divide-border-soft rounded-md bg-surface-2 px-2.5 text-sm">
      {items.map((item) => {
        const m = item.message;
        return (
          <li key={m.id} className="space-y-1 py-2">
            <div className="flex items-center gap-1.5 text-ink-muted">
              <PlatformGlyph id={m.platform} size={15} />
              <b className="truncate">{m.author}</b>
              <span className="ml-auto text-xs tabular-nums">
                {fmt.time(m.ts)}
              </span>
            </div>
            <p className="wrap-anywhere">{item.text}</p>
            <div className="flex flex-wrap items-center gap-1">
              {items.length > 1 && <Actions item={item} />}
              {(items.length > 1 || split.has(m.id)) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  onClick={() => act({ type: "separate", id: m.id })}
                >
                  <Split className="size-3.5" />
                  {t(split.has(m.id) ? "questions.join" : "questions.split")}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="px-2"
                onClick={() => act({ type: "dismiss", ids: [m.id] })}
              >
                {t("questions.hide")}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Group({ group }: { group: QuestionGroup }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { items, authors } = group;
  const first = items[0];
  const highlightedId = useStore((s) => s.highlightedMessage?.id);
  const pinned = highlightedId
    ? items.find((i) => i.message.id === highlightedId)
    : undefined;
  const author =
    authors.size === 1
      ? first.message.author
      : t("questions.people", { n: authors.size });
  return (
    <li
      className={cn(
        "border-b border-border-soft px-3 pt-2.5 pb-2",
        pinned && "bg-brass/10",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        title={t(open ? "questions.less" : "questions.more")}
        onClick={() => setOpen(!open)}
        className="group flex min-h-7 w-full items-start gap-2 text-left leading-snug font-bold"
      >
        {items.length > 1 && (
          <span className="mt-0.5 shrink-0 rounded bg-brass/15 px-1.5 py-0.5 text-sm font-extrabold text-brass-text tabular-nums">
            {items.length}×
          </span>
        )}
        <span className="min-w-0 flex-1 wrap-anywhere">
          {(pinned ?? first).text}
        </span>
        <ChevronDown
          aria-hidden
          className="mt-1 size-4 shrink-0 text-ink-muted transition-transform group-hover:text-ink group-aria-expanded:rotate-180"
        />
      </button>
      <div className="mt-1 flex items-center gap-0.5 text-sm">
        <span
          className="min-w-0 flex-1 truncate pr-1 text-ink-muted"
          title={author}
        >
          {authors.size === 1 ? (
            author
          ) : (
            <>
              <span className="hidden @min-[21rem]/questions:inline">
                {author}
              </span>
              <span className="inline-flex items-center gap-1 @min-[21rem]/questions:hidden">
                <Users className="size-4" aria-hidden />
                {authors.size}
                <span className="sr-only">{author}</span>
              </span>
            </>
          )}
        </span>
        <Actions item={pinned ?? first} />
        <Button
          size="sm"
          variant="subtle"
          className="h-9 shrink-0 px-2 font-semibold hover:bg-ok/15 hover:text-ok"
          title={t("questions.markAnswered")}
          onClick={() =>
            act({ type: "dismiss", ids: items.map((i) => i.message.id) })
          }
        >
          <Check className="size-4 text-ok" />
          {t("questions.done")}
        </Button>
      </div>
      {open && <Originals items={items} />}
    </li>
  );
}

/** The questions still waiting for an answer, the most asked first. */
export function useQuestionGroups(filter: PlatformFilter): QuestionGroup[] {
  const removed = useQuestions((s) => s.removed);
  const separated = useQuestions((s) => s.separated);
  const members = useQuestions((s) => s.listening.members);
  const list = useSyncExternalStore(subscribe, messages);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);
  return useMemo(
    () =>
      groupQuestions(
        members ? list.filter(isMember) : list,
        now,
        filter,
        removed,
        separated,
      ),
    [members, list, now, filter, removed, separated],
  );
}

export function QuestionsPanel({
  filter,
  onClose,
}: {
  filter: PlatformFilter;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const highlightFailed = useQuestions((s) => s.highlightFailed);
  const members = useQuestions((s) => s.listening.members);
  const fontSize = useStore((s) => s.config?.settings.chatFontSize ?? 14);
  const [repeats, setRepeats] = useState(false);
  const [limit, setLimit] = useState(24);
  const [settings, setSettings] = useState(false);
  const scroller = useRef<HTMLUListElement>(null);
  const [order, setOrder] = useState<Map<string, number> | null>(null);
  useEffect(() => {
    act({ type: "filter", filter });
  }, [filter]);
  const groups = useQuestionGroups(filter);
  const repeated = groups.filter((g) => g.items.length > 1);
  const visible = repeats ? repeated : groups;
  // Keep a moving chat from replacing a question underneath the pointer.
  const rank = (g: QuestionGroup) =>
    order?.get(g.items[0].message.id) ?? Number.MAX_SAFE_INTEGER;
  const rows = order ? [...visible].sort((a, b) => rank(a) - rank(b)) : visible;
  const freeze = () =>
    setOrder(
      (prev) =>
        prev ?? new Map(visible.map((g, i) => [g.items[0].message.id, i])),
    );
  const reset = () => {
    setOrder(null);
    setLimit(24);
    scroller.current?.scrollTo(0, 0);
  };
  return (
    <section
      aria-label={t("questions.title")}
      className="@container/questions flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface text-ink"
    >
      {settings && (
        <VoiceSettings filter={filter} onSettings={() => setSettings(false)} />
      )}
      <div
        className={cn("min-h-0 flex-1 flex-col", settings ? "hidden" : "flex")}
      >
        <div className="flex shrink-0 items-center gap-1 border-b border-border-soft p-2">
          {[false, true].map((mode) => (
            <Button
              key={String(mode)}
              size="sm"
              className="px-2 font-bold tabular-nums"
              variant={repeats === mode ? "primary" : "ghost"}
              aria-pressed={repeats === mode}
              onClick={() => {
                setRepeats(mode);
                reset();
              }}
            >
              {t(mode ? "questions.repeated" : "questions.all", {
                n: mode ? repeated.length : groups.length,
              })}
            </Button>
          ))}
          <Button
            size="sm"
            variant={members ? "primary" : "ghost"}
            aria-pressed={members}
            title={t("questions.members")}
            className="ml-auto size-8 shrink-0 px-0"
            onClick={() => {
              act({ type: "members", filter, value: !members });
              reset();
            }}
          >
            <Crown className="size-4" />
          </Button>
          {onClose && (
            <Button
              size="sm"
              variant="ghost"
              className="size-8 shrink-0 px-0"
              title={t("questions.close")}
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
        {highlightFailed && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 p-2 text-sm text-warn"
          >
            {t("questions.error")}
            <Button
              size="sm"
              variant="ghost"
              title={t("questions.dismissError")}
              onClick={() => act({ type: "acknowledge" })}
            >
              <X className="size-4" />
            </Button>
          </div>
        )}
        <ul
          ref={scroller}
          style={{ fontSize: Math.max(16, fontSize) }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          onScroll={({ currentTarget: el }) => {
            if (
              limit < rows.length &&
              el.scrollTop + el.clientHeight >= el.scrollHeight - 250
            )
              setLimit(limit + 24);
          }}
          onPointerEnter={freeze}
          onPointerLeave={(e) => {
            if (!e.currentTarget.querySelector(":focus-visible"))
              setOrder(null);
          }}
          onFocus={freeze}
          onBlur={(e) => {
            if (
              !e.currentTarget.contains(e.relatedTarget) &&
              !e.currentTarget.matches(":hover")
            )
              setOrder(null);
          }}
        >
          {rows.slice(0, limit).map((group) => (
            <Group key={group.items[0].message.id} group={group} />
          ))}
          {rows.length > limit && (
            <li className="p-2">
              <Button
                size="sm"
                className="w-full"
                onClick={() => setLimit(limit + 24)}
              >
                {t("questions.moreGroups")}
              </Button>
            </li>
          )}
          {!rows.length && (
            <li className="flex h-full flex-col items-center justify-center gap-3 p-3 text-center text-sm text-ink-muted">
              {t(
                members
                  ? "questions.noMembers"
                  : repeats
                    ? "questions.noRepeats"
                    : "questions.empty",
              )}
              {members && (
                <Button
                  size="sm"
                  onClick={() => act({ type: "members", filter, value: false })}
                >
                  {t("questions.everyone")}
                </Button>
              )}
              {!members && repeats && groups.length > 0 && (
                <Button
                  size="sm"
                  onClick={() => {
                    setRepeats(false);
                    reset();
                  }}
                >
                  {t("questions.all", { n: groups.length })}
                </Button>
              )}
            </li>
          )}
        </ul>
        <QuestionAudio filter={filter} onSettings={() => setSettings(true)} />
      </div>
    </section>
  );
}
