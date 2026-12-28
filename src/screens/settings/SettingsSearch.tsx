import { Search, X } from "lucide-react";
import type { KeyboardEvent, RefObject } from "react";
import { IconButton, Input } from "../../components/ui";
import { isComposing } from "../../lib/composing";
import { useI18n } from "../../lib/i18n";
import { TOPIC_NAMES, type SettingLine } from "../../lib/settingsLines";
import { TOPIC_ICONS } from "./SettingsIndex";

export function SearchField({
  ref,
  query,
  onQuery,
  found,
  onOpen,
  results,
}: {
  ref: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (query: string) => void;
  /** What it finds, or `null` while nothing is searched. */
  found: readonly SettingLine[] | null;
  onOpen: (line: SettingLine) => void;
  results: RefObject<HTMLUListElement | null>;
}) {
  const { t, tp } = useI18n();
  const onKeyDown = (event: KeyboardEvent) => {
    if (isComposing(event.nativeEvent)) return;
    if (event.key === "Escape") onQuery("");
    if (event.key === "Enter" && found?.[0]) {
      event.preventDefault();
      onOpen(found[0]);
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      results.current?.querySelector("button")?.focus();
    }
  };
  return (
    <div className="relative w-64 shrink-0">
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 top-3 size-4 text-ink-faint"
      />
      <Input
        ref={ref}
        type="search"
        placeholder={t("settings.search")}
        aria-label={t("settings.search")}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={onKeyDown}
        className="px-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <IconButton
          label={t("settings.search.clear")}
          onClick={() => {
            onQuery("");
            ref.current?.focus();
          }}
          className="absolute right-0.5 top-0.5"
        >
          <X className="size-4" />
        </IconButton>
      )}
      <span role="status" className="sr-only">
        {found?.length ? tp("settings.results", found.length) : ""}
      </span>
    </div>
  );
}

/** What a search finds, in the place of the topic; the arrows walk it and `onBack` leaves it. */
export function SearchResults({
  ref,
  query,
  found,
  onOpen,
  onBack,
}: {
  ref: RefObject<HTMLUListElement | null>;
  query: string;
  found: readonly SettingLine[];
  onOpen: (line: SettingLine) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const walk = (event: KeyboardEvent) => {
    if (event.key === "Escape") return onBack();
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const lines = [...ref.current!.querySelectorAll("button")];
    const next = lines.indexOf(event.currentTarget as HTMLButtonElement) + step;
    if (next < 0) onBack();
    else lines[next]?.focus();
  };
  if (!found.length)
    return (
      <p role="status" className="text-[15px] break-words text-ink-muted">
        {t("settings.noResults", { query: query.trim() })}
      </p>
    );
  return (
    <ul ref={ref} className="-mx-3 -my-1.5">
      {found.map((line) => {
        const Icon = TOPIC_ICONS[line.topic];
        return (
          <li key={line.id}>
            <button
              type="button"
              onClick={() => onOpen(line)}
              onKeyDown={walk}
              className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-surface-3"
            >
              <Icon
                aria-hidden
                className="size-[18px] shrink-0 text-ink-faint"
                strokeWidth={2.2}
              />
              <span className="min-w-0 flex-1 text-[15px] font-semibold">
                {t(line.name)}
              </span>
              <span className="text-[13px] text-ink-muted">
                {t(TOPIC_NAMES[line.topic])}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
