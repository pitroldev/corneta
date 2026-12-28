import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Crown, ListFilter, MessageCircleQuestion, X } from "lucide-react";
import { PanelHead } from "../../components/PanelHead";
import { MenuItem, Popup } from "../../components/Popup";
import { Button, IconButton } from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import { chatLetters } from "../../lib/liveLayout";
import { useStore } from "../../lib/store";
import { subscribeVisibleChat } from "../../lib/store/chat";
import {
  groupQuestions,
  isMember,
  type PlatformFilter,
  type QuestionGroup,
} from "../../lib/chatQuestions";
import { cn } from "../../lib/utils";
import { QuestionAudio, VoiceSettings } from "./QuestionAudio";
import { QuestionCard, QuestionLine } from "./QuestionGroups";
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
  roomy = false,
}: {
  /** Without one it lists every platform, and leaves alone the ones the headphones play. */
  filter?: PlatformFilter;
  onClose?: () => void;
  /** A panel of the big window: it says its name, and what to list goes to a menu. */
  roomy?: boolean;
}) {
  const { t } = useI18n();
  const highlightFailed = useQuestions((s) => s.highlightFailed);
  const members = useQuestions((s) => s.listening.members);
  const fontSize = useStore((s) =>
    chatLetters(s.config?.settings.chatFontSize, roomy),
  );
  const [repeats, setRepeats] = useState(false);
  const [limit, setLimit] = useState(24);
  const [settings, setSettings] = useState(false);
  const scroller = useRef<HTMLUListElement>(null);
  const [order, setOrder] = useState<Map<string, number> | null>(null);
  useEffect(() => {
    if (filter !== undefined) act({ type: "filter", filter });
  }, [filter]);
  const groups = useQuestionGroups(filter ?? null);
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
  const show = (mode: boolean) => {
    setRepeats(mode);
    reset();
  };
  const onlyMembers = (value: boolean) => {
    act({ type: "members", filter, value });
    reset();
  };
  const lists = [false, true].map((mode) => ({
    mode,
    label: t(mode ? "questions.repeated" : "questions.all", {
      n: mode ? repeated.length : groups.length,
    }),
  }));
  const Row = roomy ? QuestionCard : QuestionLine;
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
        {roomy ? (
          <PanelHead
            icon={MessageCircleQuestion}
            title={t("questions.tab")}
            count={groups.length}
          >
            <Popup
              menu
              label={t("questions.which")}
              trigger={(props, open) => (
                <IconButton
                  label={t("questions.which")}
                  on={open || repeats || members}
                  {...props}
                >
                  <ListFilter className="size-4" />
                </IconButton>
              )}
            >
              {(close) => (
                <>
                  {lists.map(({ mode, label }) => (
                    <MenuItem
                      key={String(mode)}
                      checked={repeats === mode}
                      onClick={() => {
                        show(mode);
                        close();
                      }}
                    >
                      {label}
                    </MenuItem>
                  ))}
                  <MenuItem
                    checked={members}
                    className="mt-1"
                    onClick={() => onlyMembers(!members)}
                  >
                    {t("questions.members")}
                  </MenuItem>
                </>
              )}
            </Popup>
          </PanelHead>
        ) : (
          <div className="flex shrink-0 items-center gap-1 border-b border-border-soft p-2">
            {lists.map(({ mode, label }) => (
              <Button
                key={String(mode)}
                size="sm"
                className="px-2 font-bold tabular-nums"
                variant={repeats === mode ? "primary" : "ghost"}
                aria-pressed={repeats === mode}
                onClick={() => show(mode)}
              >
                {label}
              </Button>
            ))}
            <Button
              size="sm"
              variant={members ? "primary" : "ghost"}
              aria-pressed={members}
              title={t("questions.members")}
              className="ml-auto size-8 shrink-0 px-0"
              onClick={() => onlyMembers(!members)}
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
        )}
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
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain",
            roomy && "flex flex-col gap-2 p-3",
          )}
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
            <Row key={group.items[0].message.id} group={group} />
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
            <li className="flex h-full flex-col items-center justify-center gap-3 p-3 text-center text-sm text-balance text-ink-muted">
              {t(
                members
                  ? "questions.noMembers"
                  : repeats
                    ? "questions.noRepeats"
                    : "questions.empty",
              )}
              {members && (
                <Button size="sm" onClick={() => onlyMembers(false)}>
                  {t("questions.everyone")}
                </Button>
              )}
              {!members && repeats && groups.length > 0 && (
                <Button size="sm" onClick={() => show(false)}>
                  {lists[0].label}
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
