import { useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Headphones,
  Pin,
  PinOff,
  Split,
  Users,
} from "lucide-react";
import { Button, PlatformGlyph } from "../../components/ui";
import type { Question, QuestionGroup } from "../../lib/chatQuestions";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { cn } from "../../lib/utils";
import { act, useQuestions } from "./questionSession";

function Actions({
  item,
  labelled = false,
}: {
  item: Question;
  /** With room for them, the words go next to the icons. */
  labelled?: boolean;
}) {
  const { t } = useI18n();
  const { id } = item.message;
  const pinned = useStore((s) => s.highlightedMessage?.id === id);
  const enabled = useQuestions((s) => s.listening.enabled);
  const active = useQuestions((s) => s.listening.current?.key === item.key);
  const pin = t(pinned ? "questions.unpin" : "questions.pin");
  const hear = t(active ? "questions.playing" : "questions.hear");
  const look = labelled ? "h-9 px-2.5" : "size-9 shrink-0 px-0";
  return (
    <>
      <Button
        size="sm"
        variant={pinned ? "primary" : "ghost"}
        aria-pressed={pinned}
        title={labelled ? undefined : pin}
        className={look}
        onClick={() => act({ type: "highlight", id })}
      >
        {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
        {labelled && pin}
      </Button>
      {enabled && (
        <Button
          size="sm"
          variant="ghost"
          title={labelled ? undefined : hear}
          className={cn(look, active && "text-brass-text")}
          disabled={active}
          onClick={() => act({ type: "hear", id })}
        >
          <Headphones className="size-4" />
          {labelled && hear}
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

function useGroup({ items, authors }: QuestionGroup) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const first = items[0];
  const highlightedId = useStore((s) => s.highlightedMessage?.id);
  const pinned = highlightedId
    ? items.find((i) => i.message.id === highlightedId)
    : undefined;
  return {
    open,
    pinned: !!pinned,
    item: pinned ?? first,
    author:
      authors.size === 1
        ? first.message.author
        : t("questions.people", { n: authors.size }),
    toggle: {
      type: "button",
      "aria-expanded": open,
      title: t(open ? "questions.less" : "questions.more"),
      onClick: () => setOpen(!open),
    } as const,
    answer: () => act({ type: "dismiss", ids: items.map((i) => i.message.id) }),
  };
}

function Times({ n, className }: { n: number; className?: string }) {
  return (
    n > 1 && (
      <span
        className={cn(
          "shrink-0 rounded bg-brass/15 px-1.5 py-0.5 text-sm font-extrabold text-brass-text tabular-nums",
          className,
        )}
      >
        {n}×
      </span>
    )
  );
}

const Chevron = ({ className }: { className: string }) => (
  <ChevronDown
    aria-hidden
    className={cn(
      "shrink-0 text-ink-muted transition-transform group-hover:text-ink group-aria-expanded:rotate-180",
      className,
    )}
  />
);

export function QuestionLine({ group }: { group: QuestionGroup }) {
  const { t } = useI18n();
  const { items, authors } = group;
  const { open, pinned, item, author, toggle, answer } = useGroup(group);
  return (
    <li
      className={cn(
        "border-b border-border-soft px-3 pt-2.5 pb-2",
        pinned && "bg-brass/10",
      )}
    >
      <button
        {...toggle}
        className="group flex min-h-7 w-full items-start gap-2 text-left leading-snug font-bold"
      >
        <Times n={items.length} className="mt-0.5" />
        <span className="min-w-0 flex-1 wrap-anywhere">{item.text}</span>
        <Chevron className="mt-1 size-4" />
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
        <Actions item={item} />
        <Button
          size="sm"
          variant="subtle"
          className="h-9 shrink-0 px-2 font-semibold hover:bg-ok/15 hover:text-ok"
          title={t("questions.markAnswered")}
          onClick={answer}
        >
          <Check className="size-4 text-ok" />
          {t("questions.done")}
        </Button>
      </div>
      {open && <Originals items={items} />}
    </li>
  );
}

/** The same question in the big window, where only the answer waits for a click. */
export function QuestionCard({ group }: { group: QuestionGroup }) {
  const { t } = useI18n();
  const { items } = group;
  const { open, pinned, item, author, toggle, answer } = useGroup(group);
  const more: ReactNode = (open || pinned) && (
    <div className="mt-1.5 @min-[24rem]/questions:pl-[38px]">
      <Actions item={item} labelled />
      {open && <Originals items={items} />}
    </div>
  );
  return (
    <li
      className={cn(
        "rounded-md border-l-[3px] px-3 py-2.5",
        pinned ? "border-brass bg-brass/15" : "border-info bg-info/10",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="hidden @min-[24rem]/questions:block">
          <PlatformGlyph id={item.message.platform} size={26} />
        </span>
        <button {...toggle} className="group min-w-0 flex-1 text-left">
          <span className="flex items-center gap-1.5 text-[13px] leading-tight text-ink-muted">
            <span className="@min-[24rem]/questions:hidden">
              <PlatformGlyph id={item.message.platform} size={16} />
            </span>
            <Times n={items.length} />
            <span className="truncate">{author}</span>
            <Chevron className="size-3.5" />
          </span>
          <span className="mt-0.5 block font-semibold leading-snug wrap-anywhere">
            {item.text}
          </span>
        </button>
        <Button
          size="sm"
          className="h-9 shrink-0 bg-surface px-2.5 font-semibold hover:bg-ok/15 hover:text-ok"
          title={t("questions.markAnswered")}
          onClick={answer}
        >
          {t("questions.done")}
        </Button>
      </div>
      {more}
    </li>
  );
}
