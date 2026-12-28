import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AlertTriangle, LogIn, Send } from "lucide-react";
import { Button, Input, PlatformGlyph } from "../../components/ui";
import { api } from "../../lib/api";
import {
  CATEGORY_SEARCH_DEBOUNCE_MS,
  moveHighlight,
  shouldSearchCategory,
} from "../../lib/categorySearch";
import { isComposing } from "../../lib/composing";
import { useI18n, useT } from "../../lib/i18n";
import {
  NO_ANSWER,
  sendInfo,
  useLiveInfo,
  useTitleReach,
  useTroubles,
  useWaitingInfo,
} from "../../lib/liveInfo";
import { PLATFORMS } from "../../lib/platforms";
import { joinNames } from "../../lib/readiness";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { CategorySuggestion } from "../../lib/types";
import { cn } from "../../lib/utils";
import { accountProvider, type AccountPlatform } from "../../platforms";
import { TitleField } from "./TitleField";

const SAVE_AFTER_MS = 600;
const GAME_MAX = 100;

/** Text that saves itself: when its field loses focus, and a moment after the typing stops. */
export function useSavedText(saved: string, save: (text: string) => void) {
  const [text, setText] = useState(saved);
  const [known, setKnown] = useState(saved);
  if (known !== saved) {
    setKnown(saved);
    // Another profile, the phone or the game that has just opened changed it.
    if (saved !== text.trim()) setText(saved);
  }
  const commit = (value = text) => {
    if (value.trim() !== saved) save(value.trim());
  };
  useEffect(() => {
    if (text.trim() === saved) return;
    const id = setTimeout(() => save(text.trim()), SAVE_AFTER_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` is new on every render.
  }, [text, saved]);
  return { text, setText, commit };
}

/** The game, with the categories the platforms know by that name. */
export function GameField({
  value,
  onChange,
  onPick,
  onBlur,
  onEnter,
  className,
}: {
  value: string;
  onChange: (name: string) => void;
  onPick: (name: string) => void;
  onBlur?: () => void;
  onEnter: () => void;
  className?: string;
}) {
  const t = useT();
  const [query, setQuery] = useState<string | null>(null);
  const [found, setFound] = useState<CategorySuggestion[]>([]);
  const [listed, setListed] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const listId = useId();
  const shown = listed && found.length > 0;

  useEffect(() => {
    if (query === null || !shouldSearchCategory(query)) return;
    let current = true;
    const timer = setTimeout(() => {
      api.searchStreamCategories(query).then(
        (categories) => {
          if (!current) return;
          setFound(categories);
          setHighlight(-1);
          setListed(categories.length > 0);
        },
        () => current && setListed(false),
      );
    }, CATEGORY_SEARCH_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);
  useEffect(() => {
    if (shown && highlight >= 0)
      document
        .getElementById(`${listId}-${highlight}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [highlight, shown, listId]);

  const pick = (name: string) => {
    setQuery(null);
    setListed(false);
    onPick(name);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (isComposing(event.nativeEvent)) return;
    const next = moveHighlight(highlight, found.length, event.key);
    if (next !== null) {
      event.preventDefault();
      setListed(true);
      setHighlight(next);
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      event.stopPropagation();
      setListed(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (shown && highlight >= 0) pick(found[highlight].name);
      else {
        setListed(false);
        onEnter();
      }
    }
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      <Input
        value={value}
        role="combobox"
        aria-label={t("golive.info.game")}
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={
          shown && highlight >= 0 ? `${listId}-${highlight}` : undefined
        }
        placeholder={t("golive.info.game.empty")}
        maxLength={GAME_MAX}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          if (!shouldSearchCategory(e.target.value)) setListed(false);
        }}
        onBlur={() => {
          setListed(false);
          onBlur?.();
        }}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("golive.info.game.found")}
          className="absolute right-0 top-full z-30 mt-1 max-h-64 w-full min-w-64 overflow-auto rounded-md border-2 border-border bg-surface-2 py-1 pop"
        >
          {found.map(({ name, platforms }, i) => (
            <li
              key={name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              // Keep focus in the field so its blur does not close the list before the click.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(name)}
              // The field drives the list from the keyboard; this covers assistive tech that activates options.
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") pick(name);
              }}
              className={cn(
                "flex cursor-pointer select-none items-center justify-between gap-3 px-3 py-2 text-sm text-ink transition-colors",
                i === highlight && "bg-surface-3",
              )}
            >
              <span className="truncate">{name}</span>
              <span
                className="flex shrink-0 items-center gap-1"
                title={platforms
                  .map((id) => accountProvider(id)?.name ?? id)
                  .join(", ")}
              >
                {platforms.map((id) => (
                  <PlatformGlyph key={id} id={id} size={14} />
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Sends to these platforms and says it went, unless one of them has something to say. */
export function useSendInfo() {
  const { t, locale } = useI18n();
  return async (ids: readonly AccountPlatform[]) => {
    const took = await sendInfo(ids);
    if (took.length === 0 || took.length < ids.length) return;
    const names = ids.map((id) => {
      const { pt, name } = accountProvider(id)!;
      return locale === "pt-BR" ? pt.on : name;
    });
    toast.success(t("golive.game.where", { platforms: joinNames(names, t) }));
  };
}

/** Why a platform did not take the title, or a part of it, and another try. */
export function InfoTroubles({ className }: { className?: string }) {
  const t = useT();
  const troubles = useTroubles();
  const busy = useLiveInfo((s) => s.busy);
  const send = useSendInfo();
  const refused = troubles.flatMap(({ id, refused }) => (refused ? [id] : []));
  if (troubles.length === 0) return null;
  return (
    <div role="status" className={cn("flex items-start gap-2", className)}>
      <ul className="min-w-0 flex-1 space-y-0.5 text-[13px] text-ink-muted">
        {troubles.map(({ id, reason, refused }) => (
          <li key={id} className="flex items-start gap-1.5">
            <AlertTriangle
              className={cn(
                "mt-0.5 size-3.5 shrink-0",
                refused ? "text-bad" : "text-warn",
              )}
            />
            <span className="min-w-0 break-words" data-selectable>
              <strong className="text-ink">{accountProvider(id)!.name}:</strong>{" "}
              {reason === NO_ANSWER ? t("golive.info.silent") : reason}
            </span>
          </li>
        ))}
      </ul>
      {refused.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          loading={busy}
          onClick={() => void send(refused)}
        >
          {t("golive.error.retry")}
        </Button>
      )}
    </div>
  );
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex h-5 items-center text-[13px] font-semibold text-ink-muted">
        {label}
      </div>
      {children}
    </div>
  );
}

/** Title and game before the live; GO LIVE takes them along. */
export function InfoFields({ disabled }: { disabled: boolean }) {
  const t = useT();
  const { streamTitle, streamCategory } = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const requestChatConfig = useStore((s) => s.requestChatConfig);
  const canSignIn = useStore((s) =>
    s.config!.targets.some(
      (target) => target.enabled && PLATFORMS[target.platformId]?.account,
    ),
  );
  const accounts = useTitleReach();
  const waiting = useWaitingInfo();
  const busy = useLiveInfo((s) => s.busy);
  const send = useSendInfo();
  const title = useSavedText(streamTitle, (text) =>
    setSettings({ streamTitle: text }),
  );
  const game = useSavedText(streamCategory, (text) =>
    setSettings({ streamCategory: text }),
  );

  if (accounts.all.length === 0)
    return canSignIn ? (
      <div className="flex min-h-14 items-center gap-3 rounded-lg bg-surface py-2 pl-4 pr-3">
        <p className="min-w-0 flex-1 text-pretty text-sm text-ink-muted">
          {t("golive.info.signIn.why")}
        </p>
        <Button
          size="sm"
          onClick={() => {
            requestChatConfig("conta");
            requestNavigate("chat");
          }}
        >
          <LogIn className="size-4" /> {t("golive.info.signIn")}
        </Button>
      </div>
    ) : null;

  const games = accounts.all.some((id) => {
    const { games, broadCategories } = accountProvider(id)!.streamInfo;
    return games || broadCategories;
  });
  const sendNow = () => {
    title.commit();
    game.commit();
    // What was typed a moment ago is in the store, not in this render.
    if (waiting.length > 0) void send(waiting);
  };
  return (
    <fieldset disabled={disabled} className="shrink-0">
      <div
        className={cn(
          "grid gap-5",
          games && "grid-cols-[minmax(0,1fr)_minmax(11rem,28%)]",
        )}
      >
        <Field
          label={
            <>
              <span className="flex-1">{t("golive.info.title")}</span>
              {waiting.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  title={t("golive.info.sendNow.why")}
                  onClick={sendNow}
                  className="inline-flex min-h-6 items-center gap-1.5 font-bold text-brass hover:underline disabled:opacity-50"
                >
                  <Send className="size-3.5" /> {t("golive.info.sendNow")}
                </button>
              )}
            </>
          }
        >
          <TitleField
            value={title.text}
            game={game.text}
            disabled={disabled}
            onChange={title.setText}
            onPick={(used) => {
              const streamTitle = used.title;
              const streamCategory = (games && used.game) || game.text;
              title.setText(streamTitle);
              game.setText(streamCategory);
              setSettings({ streamTitle, streamCategory });
            }}
            onBlur={() => title.commit()}
            onEnter={() => title.commit()}
          />
        </Field>
        {games && (
          <Field label={t("golive.info.game")}>
            <GameField
              value={game.text}
              onChange={game.setText}
              onPick={(name) => {
                game.setText(name);
                game.commit(name);
              }}
              onBlur={() => game.commit()}
              onEnter={() => game.commit()}
            />
          </Field>
        )}
      </div>
      <InfoTroubles className="mt-2" />
    </fieldset>
  );
}
