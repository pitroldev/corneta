import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { X } from "lucide-react";
import { Input } from "../../components/ui";
import { IS_MAC } from "../../lib/api/runtime";
import { moveHighlight } from "../../lib/categorySearch";
import { isComposing } from "../../lib/composing";
import { useI18n } from "../../lib/i18n";
import { sayDeleted } from "../../lib/removal";
import { ignoreSecondClick } from "../../lib/secondClick";
import {
  listRoom,
  titlesToOffer,
  whenUsed,
  type UsedTitle,
} from "../../lib/usedTitles";
import { removeTitle, useUsedTitles } from "../../lib/useUsedTitles";
import { cn } from "../../lib/utils";

const TITLE_MAX = 140;
const LIST_MAX = 372;

/** The title of a live, with the ones that were used before. Leaving it changes nothing. */
export function TitleField({
  value,
  game,
  disabled = false,
  autoFocus = false,
  onChange,
  onPick,
  onBlur,
  onEnter,
  className,
}: {
  value: string;
  /** What the game field says now. */
  game: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onChange: (title: string) => void;
  onPick: (used: UsedTitle) => void;
  onBlur?: () => void;
  onEnter?: () => void;
  className?: string;
}) {
  const { t, fmt, locale } = useI18n();
  const used = useUsedTitles();
  const [listed, setListed] = useState(false);
  /** Null until something is typed, as the title already there is not a search. */
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(-1);
  const [room, setRoom] = useState({ above: false, height: LIST_MAX });
  const [now, setNow] = useState(Date.now);
  const field = useRef<HTMLDivElement>(null);
  /** The window lost the focus with the cursor here, and will give it back. */
  const away = useRef(false);
  const id = useId();
  const offered = titlesToOffer(used, { title: value, game }, query ?? "");
  const shown = listed && !disabled && offered.length > 0;

  const list = () => {
    setNow(Date.now());
    setQuery(null);
    setHighlight(-1);
    setListed(true);
  };
  const pick = (title: UsedTitle) => {
    setListed(false);
    onPick({ ...title, title: title.title.slice(0, TITLE_MAX) });
  };
  const remove = (title: UsedTitle) => {
    ignoreSecondClick();
    setHighlight(-1);
    // The live that had it stays, and it goes by this same name.
    sayDeleted(t, title.title, removeTitle(title), { said: "core.unlisted" });
  };

  useLayoutEffect(() => {
    if (!shown) return;
    const measure = () => {
      const screen = document.getElementById("screen-scroll") ?? document.body;
      const { top, bottom } = screen.getBoundingClientRect();
      // The buttons at the foot stay in sight, whatever is typed.
      const foot = screen
        .querySelector("[data-live-bar]")
        ?.getBoundingClientRect().top;
      setRoom(
        listRoom(field.current!.getBoundingClientRect(), {
          top,
          bottom: Math.min(bottom, foot ?? bottom),
        }),
      );
    };
    measure();
    addEventListener("resize", measure);
    addEventListener("scroll", measure, { capture: true, passive: true });
    return () => {
      removeEventListener("resize", measure);
      removeEventListener("scroll", measure, { capture: true });
    };
  }, [shown]);
  useEffect(() => {
    if (shown && highlight >= 0)
      document
        .getElementById(`${id}-${highlight}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [highlight, shown, id]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (isComposing(event.nativeEvent)) return;
    const chosen = shown ? offered[highlight] : undefined;
    const next = moveHighlight(highlight, offered.length, event.key);
    if (next !== null) {
      event.preventDefault();
      if (!shown) list();
      setHighlight(next);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      event.stopPropagation();
      setListed(false);
    } else if (
      chosen &&
      event.shiftKey &&
      // The key that says "delete" on a Mac is this other one.
      (event.key === "Delete" || (IS_MAC && event.key === "Backspace"))
    ) {
      event.preventDefault();
      remove(chosen);
    } else if (event.key === "Enter") {
      if (chosen) {
        event.preventDefault();
        pick(chosen);
      } else {
        setListed(false);
        onEnter?.();
      }
    }
  };

  return (
    <div ref={field} className={cn("relative min-w-0", className)}>
      <Input
        // eslint-disable-next-line jsx-a11y/no-autofocus -- Only where the streamer has just asked to type.
        autoFocus={autoFocus}
        spellCheck
        role="combobox"
        aria-label={t("golive.info.title")}
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={id}
        aria-activedescendant={
          shown && highlight >= 0 ? `${id}-${highlight}` : undefined
        }
        placeholder={t("golive.info.title.empty")}
        value={value}
        maxLength={TITLE_MAX}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          setHighlight(-1);
          setListed(true);
        }}
        onFocus={() => {
          if (!away.current) list();
          away.current = false;
        }}
        onClick={() => {
          if (!shown) list();
        }}
        onBlur={(e) => {
          away.current = document.activeElement === e.currentTarget;
          setListed(false);
          onBlur?.();
        }}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <div
          role="presentation"
          // Keep focus in the field so its blur does not close the list before the click.
          onMouseDown={(e) => e.preventDefault()}
          className={cn(
            "absolute inset-x-0 z-30 flex flex-col rounded-lg border-2 border-border bg-surface-2 p-1.5 pop",
            room.above ? "bottom-full mb-2" : "top-full mt-2",
          )}
          style={{ maxHeight: Math.min(LIST_MAX, room.height) }}
        >
          <p
            id={`${id}-title`}
            className="px-3 pb-1.5 pt-1.5 text-[13px] font-semibold text-ink-muted"
          >
            {t("golive.info.used")}
          </p>
          <ul
            id={id}
            role="listbox"
            aria-labelledby={`${id}-title`}
            className="min-h-0 overflow-y-auto"
          >
            {offered.map((one, i) => (
              <li
                key={one.key}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === highlight}
                aria-keyshortcuts={IS_MAC ? "Shift+Backspace" : "Shift+Delete"}
                onMouseMove={() => i !== highlight && setHighlight(i)}
                onClick={() => pick(one)}
                // The field drives the list from the keyboard; this covers assistive tech that activates options.
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") pick(one);
                }}
                className={cn(
                  "flex cursor-pointer select-none items-center gap-3 rounded-md py-2 pl-3 pr-1 transition-colors",
                  i === highlight && "bg-surface-3",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span
                    title={one.title}
                    className="block truncate text-[15px] font-bold"
                  >
                    {one.title}
                  </span>
                  <span className="block truncate text-[13px] text-ink-muted">
                    {[one.game, whenUsed(one.at, now, locale)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {one.peak !== undefined && (
                  <span className="shrink-0 text-right leading-none">
                    <b className="block font-display text-lg leading-none tabular-nums">
                      {fmt.num(one.peak)}
                    </b>
                    <span className="text-[11px] text-ink-muted">
                      {t("golive.info.used.peak")}
                    </span>
                  </span>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  title={t("golive.info.used.remove.key")}
                  aria-label={t("golive.info.used.remove", {
                    title: one.title,
                  })}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(one);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
