import { useEffect, useRef } from "react";
import { AtSign, MessageCircleQuestion, X } from "lucide-react";
import { IconButton, Input } from "../../components/ui";
import { useT } from "../../lib/i18n";

export interface ChatSearch {
  query: string;
  cue: "mention" | "question" | null;
}

export const NO_SEARCH: ChatSearch = { query: "", cue: null };

const CUES = [
  ["mention", AtSign, "chat.feed.mentions"],
  ["question", MessageCircleQuestion, "chat.feed.questions"],
] as const;

/** The search field and its filters, on the line of whoever shows them. */
export function ChatSearchField({
  value,
  onChange,
  onClose,
}: {
  value: ChatSearch;
  onChange: (value: ChatSearch) => void;
  /** Without it the field is always there, and the last button only clears it. */
  onClose?: () => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const opened = !!onClose;
  useEffect(() => {
    if (opened) input.current?.focus();
  }, [opened]);
  const leave = () => {
    onChange(NO_SEARCH);
    onClose?.();
  };
  return (
    <>
      <Input
        ref={input}
        type="search"
        aria-label={t("chat.feed.search")}
        placeholder={t("chat.feed.search")}
        value={value.query}
        onChange={(e) => onChange({ ...value, query: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          leave();
        }}
        className="h-8 min-w-24 flex-1 px-2 outline-none! [&::-webkit-search-cancel-button]:hidden"
      />
      {CUES.map(([cue, Icon, label]) => (
        <button
          key={cue}
          type="button"
          aria-label={t(label)}
          aria-pressed={value.cue === cue}
          data-on-brass={value.cue === cue ? "" : undefined}
          onClick={() =>
            onChange({ ...value, cue: value.cue === cue ? null : cue })
          }
          className="h-8 shrink-0 rounded-md px-2 text-xs font-semibold text-ink-muted hover:bg-surface-3 hover:text-ink aria-pressed:bg-brass aria-pressed:text-brass-ink"
        >
          <span className="group-data-[fit~=3]/bar:hidden">{t(label)}</span>
          <Icon
            className="hidden size-4 group-data-[fit~=3]/bar:block"
            aria-hidden
          />
        </button>
      ))}
      {(opened || value.query || value.cue) && (
        <IconButton
          label={t(opened ? "chat.feed.closeSearch" : "chat.feed.clearSearch")}
          onClick={leave}
          className="size-8"
        >
          <X className="size-4" />
        </IconButton>
      )}
    </>
  );
}
