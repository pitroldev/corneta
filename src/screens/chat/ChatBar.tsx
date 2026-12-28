import { useEffect, useRef, type ReactNode } from "react";
import { Search } from "lucide-react";
import { IconButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { shortcutLabel } from "../../lib/shortcuts";
import { useFitRow } from "../../lib/useFitRow";
import { cn } from "../../lib/utils";
import { ChatSearchField, NO_SEARCH, type ChatSearch } from "./ChatSearch";
import { PlatformButtons } from "./PlatformButtons";
import type { ChatPlatforms } from "./useChatPlatforms";

/** The one line of controls above the chat: platforms, search and what else can be shown. */
export function ChatBar({
  compact = false,
  search,
  onSearch,
  details,
  children,
  ...platforms
}: {
  chat: ChatPlatforms;
  audience: boolean;
  compact?: boolean;
  connecting: boolean;
  onReconnect: () => void;
  /** null while the search is closed. */
  search: ChatSearch | null;
  /** Absent while there is no chat to search. */
  onSearch?: (search: ChatSearch | null) => void;
  /** Next to the platforms. */
  details?: ReactNode;
  /** At the end of the line. */
  children: ReactNode;
}) {
  const t = useT();
  const bar = useFitRow(5);
  const searching = !!onSearch && search !== null;

  const open = useRef(onSearch);
  useEffect(() => {
    open.current = onSearch;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !open.current ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "f" ||
        document.querySelector('[role="dialog"]')
      )
        return;
      event.preventDefault();
      const field =
        bar.current?.querySelector<HTMLInputElement>("[type=search]");
      if (!field) return open.current(NO_SEARCH);
      field.focus();
      field.select();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [bar]);

  const wasSearching = useRef(false);
  useEffect(() => {
    // The field took the focus away with it.
    if (wasSearching.current && document.activeElement === document.body)
      bar.current
        ?.querySelector<HTMLButtonElement>("[data-search]")
        ?.focus({ preventScroll: true });
    wasSearching.current = searching;
  }, [searching, bar]);

  return (
    <div
      ref={bar}
      className={cn(
        "group/bar flex shrink-0 items-center gap-1.5 overflow-hidden border-b border-border-soft data-[fit~=5]:gap-0.5",
        compact ? "h-11 px-2" : "h-14 px-2.5",
      )}
    >
      {searching ? (
        <ChatSearchField
          value={search}
          onChange={onSearch}
          onClose={() => onSearch(null)}
        />
      ) : (
        <>
          <PlatformButtons compact={compact} {...platforms} />
          {details}
          <span className="flex-1" />
          {onSearch && (
            <IconButton
              data-search
              label={`${t("chat.feed.search")} · ${shortcutLabel("CmdOrCtrl+KeyF")}`}
              aria-label={t("chat.feed.search")}
              onClick={() => onSearch(NO_SEARCH)}
              className={cn(compact && "size-8")}
            >
              <Search className={compact ? "size-4" : "size-[18px]"} />
            </IconButton>
          )}
        </>
      )}
      {!searching && children}
    </div>
  );
}
