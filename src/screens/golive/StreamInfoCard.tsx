import { useEffect, useId, useState } from "react";
import { ACCOUNT_PLATFORMS, accountProvider } from "../../platforms";
import { AnimatePresence, m } from "framer-motion";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  LogIn,
  Megaphone,
} from "lucide-react";
import { api } from "../../lib/api";
import {
  CATEGORY_SEARCH_DEBOUNCE_MS,
  moveHighlight,
  shouldSearchCategory,
} from "../../lib/categorySearch";
import type { CategorySuggestion } from "../../lib/types";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { cn, errMsg } from "../../lib/utils";
import { rich, useT } from "../../lib/i18n";
import { Button, Card, Input, PlatformGlyph } from "../../components/ui";
import { Select } from "../../components/Select";
import { OptionCheck } from "./parts";

const PLAT_LABEL: Record<string, string> = {
  twitch: "Twitch",
  youtube: "YouTube",
  kick: "Kick",
};

/** Title and category for every signed-in platform, plus the automatic YouTube broadcast options. */
export function StreamInfoCard() {
  const t = useT();
  const chatLogin = useStore((s) => s.chatLogin);
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const requestNavigate = useStore((s) => s.requestNavigate);
  const requestChatConfig = useStore((s) => s.requestChatConfig);
  const targets = ACCOUNT_PLATFORMS.filter(
    (p) => chatLogin[p].state === "connected",
  );
  const autoBroadcast = targets.some(
    (p) => accountProvider(p)?.connect === "auto-broadcast",
  );
  const profiles = useStore((s) => s.config!.profiles);
  const activeProfileId = useStore((s) => s.config!.activeProfileId);
  const loadProfile = useStore((s) => s.loadProfile);
  const engineState = useStore((s) => s.snapshot.state);
  const onAir = engineState === "live" || engineState === "starting";
  const [title, setTitleLocal] = useState(settings.streamTitle ?? "");
  const [game, setGame] = useState(settings.streamCategory ?? "");
  const [youtubeOpen, setYoutubeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Record<
    string,
    { ok: boolean; error?: string; warn?: string }
  > | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const listId = useId();
  const [applied, setApplied] = useState(() => ({
    title: title.trim(),
    game: game.trim(),
  }));
  const pending =
    title.trim() !== applied.title || game.trim() !== applied.game;
  useEffect(() => {
    if (listOpen && highlight >= 0)
      document
        .getElementById(listId + "-" + highlight)
        ?.scrollIntoView({ block: "nearest" });
  }, [highlight, listOpen, listId]);

  // A profile switch brings that profile's title and category into the fields.
  const [shownProfile, setShownProfile] = useState(activeProfileId);
  if (shownProfile !== activeProfileId) {
    setShownProfile(activeProfileId);
    setApplied({
      title: (settings.streamTitle ?? "").trim(),
      game: (settings.streamCategory ?? "").trim(),
    });
    setTitleLocal(settings.streamTitle ?? "");
    setGame(settings.streamCategory ?? "");
    setResults(null);
    setQuery(null);
    setListOpen(false);
  }

  useEffect(() => {
    if (query === null || !shouldSearchCategory(query)) return;
    let current = true;
    const timer = setTimeout(() => {
      api
        .searchStreamCategories(query)
        .then((found) => {
          if (!current) return;
          setSuggestions(found);
          setHighlight(-1);
          setListOpen(found.length > 0);
        })
        .catch(() => {
          if (current) setListOpen(false);
        });
    }, CATEGORY_SEARCH_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  if (targets.length === 0) {
    return (
      <Card className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-brass">
          <Megaphone className="size-5" />
        </span>
        <div className="min-w-48 flex-1">
          <h3 className="text-lg">{t("golive.streamInfo.title")}</h3>
          <p className="text-xs text-ink-faint">
            {t("golive.streamInfo.teaser")}
          </p>
        </div>
        <Button
          variant="subtle"
          size="sm"
          onClick={() => {
            requestChatConfig("conta");
            requestNavigate("chat");
          }}
        >
          <LogIn className="size-4" /> {t("golive.streamInfo.signIn")}
        </Button>
      </Card>
    );
  }

  // The persisted title also feeds automatic YouTube broadcast creation.
  const persistTitle = () => {
    const trimmed = title.trim();
    if (trimmed !== settings.streamTitle) setSettings({ streamTitle: trimmed });
  };
  const onTitle = (v: string) => {
    setTitleLocal(v);
    setResults(null);
  };
  const persistGame = (value = game) => {
    const trimmed = value.trim();
    if (trimmed !== settings.streamCategory)
      setSettings({ streamCategory: trimmed });
  };
  const onGame = (v: string) => {
    setGame(v);
    setResults(null);
    setQuery(v);
    if (!shouldSearchCategory(v)) setListOpen(false);
  };
  const pick = (name: string) => {
    setGame(name);
    setQuery(null);
    setListOpen(false);
    setResults(null);
    persistGame(name);
  };
  const listShown = listOpen && suggestions.length > 0;

  const apply = async () => {
    if (busy) return;
    if (!title.trim()) {
      toast.error(t("golive.streamInfo.needTitle"));
      return;
    }
    persistTitle();
    persistGame();
    setListOpen(false);
    setBusy(true);
    setResults(null);
    try {
      const r = await api.setStreamInfo(title.trim(), game.trim() || undefined);
      setResults(r);
      const okN = Object.values(r).filter((x) => x.ok).length;
      const total = Object.keys(r).length;
      if (okN === total && total > 0)
        setApplied({ title: title.trim(), game: game.trim() });
      if (okN === total)
        toast.success(t("golive.streamInfo.applied", { n: okN }));
      else toast.error(t("golive.streamInfo.partial", { ok: okN, total }));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-2 text-brass">
          <Megaphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg">{t("golive.streamInfo.title")}</h3>
          <p className="text-xs text-ink-faint">
            {t("golive.streamInfo.subtitle")}
            {pending && (
              <span
                role="status"
                className="ml-2 inline-block text-xs font-bold text-warn"
              >
                {t("golive.streamInfo.pending")}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {targets.map((p) => (
            <span
              key={p}
              className="flex items-center gap-1 rounded-sm bg-surface-2 px-1.5 py-0.5 text-[11px] font-bold text-ink-muted"
            >
              <PlatformGlyph id={p} size={14} /> {PLAT_LABEL[p]}
            </span>
          ))}
        </div>
      </div>
      {profiles.length > 1 && (
        <div
          role="group"
          aria-label={t("golive.streamInfo.profile.label")}
          className="mb-2.5 flex flex-wrap items-center gap-1.5"
        >
          <span className="pr-1 text-xs font-bold uppercase tracking-wide text-ink-faint">
            {t("golive.streamInfo.profile.label")}
          </span>
          {profiles.map((p) => {
            const on = p.id === activeProfileId;
            const name = p.name || t("platforms.profile.untitled");
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                disabled={!on && onAir}
                onClick={() => {
                  if (!on) loadProfile(p.id);
                }}
                title={
                  on
                    ? t("platforms.profile.active")
                    : onAir
                      ? t("golive.streamInfo.profile.locked")
                      : t("platforms.profile.switchTo", { name })
                }
                className={cn(
                  "h-7 max-w-[12rem] truncate rounded-md px-2.5 font-display text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50",
                  on
                    ? "bg-brass text-brass-ink"
                    : "bg-surface-2 text-ink-muted hover:text-ink",
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-1 @min-[44rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] gap-2">
        <Input
          spellCheck
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          onBlur={persistTitle}
          onKeyDown={(e) =>
            e.key === "Enter" && !busy && title.trim() && void apply()
          }
          placeholder={t("golive.streamInfo.title.placeholder")}
          aria-label={t("golive.streamInfo.title.placeholder")}
          maxLength={140}
        />
        <div className="relative min-w-0">
          <Input
            value={game}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={listShown}
            aria-controls={listId}
            aria-activedescendant={
              listShown && highlight >= 0 ? `${listId}-${highlight}` : undefined
            }
            onChange={(e) => onGame(e.target.value)}
            onBlur={() => {
              setListOpen(false);
              persistGame();
            }}
            onKeyDown={(e) => {
              const next = moveHighlight(highlight, suggestions.length, e.key);
              if (next !== null) {
                e.preventDefault();
                setListOpen(true);
                setHighlight(next);
              } else if (e.key === "Escape" && listShown) {
                e.preventDefault();
                setListOpen(false);
              } else if (e.key === "Enter") {
                if (listShown && highlight >= 0) {
                  e.preventDefault();
                  pick(suggestions[highlight].name);
                } else if (!busy && title.trim()) void apply();
              }
            }}
            placeholder={t("golive.streamInfo.game.placeholder")}
            aria-label={t("golive.streamInfo.game.placeholder")}
            maxLength={100}
          />
          {listShown && (
            <ul
              id={listId}
              role="listbox"
              aria-label={t("golive.streamInfo.game.suggestions")}
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-md border-2 border-border bg-surface-2 py-1 pop"
            >
              {suggestions.map((s, i) => (
                <li
                  key={s.name}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === highlight}
                  // Keep focus in the field so its blur does not close the list before the click.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pick(s.name)}
                  // The field drives the list from the keyboard; this covers assistive tech that activates options.
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") pick(s.name);
                  }}
                  className={cn(
                    "flex cursor-pointer select-none items-center justify-between gap-3 px-3 py-2 text-sm text-ink transition-colors",
                    i === highlight && "bg-surface-3",
                  )}
                >
                  <span className="truncate">{s.name}</span>
                  <span
                    className="flex shrink-0 items-center gap-1"
                    title={s.platforms
                      .map((p) => PLAT_LABEL[p] ?? p)
                      .join(", ")}
                  >
                    {s.platforms.map((p) => (
                      <PlatformGlyph key={p} id={p} size={14} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button
          variant="primary"
          onClick={apply}
          loading={busy}
          disabled={busy || !title.trim()}
        >
          {t("golive.streamInfo.apply")}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {results && (
          <m.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 flex flex-col gap-1">
              {Object.entries(results).map(([p, r]) => (
                <div
                  key={p}
                  className="flex min-w-0 items-center gap-1.5 text-xs"
                >
                  {!r.ok ? (
                    <AlertTriangle className="size-3.5 shrink-0 text-bad" />
                  ) : r.warn ? (
                    <AlertTriangle className="size-3.5 shrink-0 text-warn" />
                  ) : (
                    <Check
                      className="size-3.5 shrink-0 text-ok"
                      strokeWidth={2.6}
                    />
                  )}
                  <span className="shrink-0 font-semibold">
                    {PLAT_LABEL[p] ?? p}
                  </span>
                  {!r.ok && (
                    <span
                      role="status"
                      className="min-w-0 break-words text-bad"
                    >
                      · {r.error}
                    </span>
                  )}
                  {r.ok && r.warn && (
                    <span
                      role="status"
                      className="min-w-0 break-words text-warn"
                    >
                      · {r.warn}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
      {autoBroadcast && (
        <>
          <OptionCheck
            checked={settings.youtubeAutoLive}
            onToggle={() =>
              setSettings({ youtubeAutoLive: !settings.youtubeAutoLive })
            }
            title={t("golive.streamInfo.youtubeAuto.title")}
            desc={t("golive.streamInfo.youtubeAuto.desc")}
          />
          {settings.youtubeAutoLive && (
            <button
              type="button"
              onClick={() => setYoutubeOpen((v) => !v)}
              aria-expanded={youtubeOpen}
              className="mt-1.5 flex items-center gap-1 pl-7 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              {t("golive.streamInfo.youtubeOptions", {
                privacy: t(
                  settings.youtubePrivacy === "unlisted"
                    ? "golive.streamInfo.youtubePrivacy.unlisted"
                    : settings.youtubePrivacy === "private"
                      ? "golive.streamInfo.youtubePrivacy.private"
                      : "golive.streamInfo.youtubePrivacy.public",
                ),
              })}
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200",
                  youtubeOpen && "rotate-180",
                )}
              />
            </button>
          )}
          <AnimatePresence initial={false}>
            {settings.youtubeAutoLive && youtubeOpen && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="overflow-hidden"
              >
                <div className="mt-1.5 space-y-1.5 pl-7">
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-ink-muted">
                      {t("golive.streamInfo.youtubePrivacy.label")}
                    </span>
                    <Select
                      className="w-56 shrink-0"
                      value={settings.youtubePrivacy}
                      options={[
                        {
                          value: "public",
                          label: t("golive.streamInfo.youtubePrivacy.public"),
                        },
                        {
                          value: "unlisted",
                          label: t("golive.streamInfo.youtubePrivacy.unlisted"),
                        },
                        {
                          value: "private",
                          label: t("golive.streamInfo.youtubePrivacy.private"),
                        },
                      ]}
                      onChange={(youtubePrivacy) =>
                        setSettings({ youtubePrivacy })
                      }
                    />
                  </label>
                  <OptionCheck
                    className="mt-0"
                    checked={settings.youtubeMadeForKids}
                    onToggle={() =>
                      setSettings({
                        youtubeMadeForKids: !settings.youtubeMadeForKids,
                      })
                    }
                    title={t("golive.streamInfo.youtubeKids.title")}
                    desc={t("golive.streamInfo.youtubeKids.desc")}
                  />
                </div>
              </m.div>
            )}
          </AnimatePresence>
          <p className="mt-1.5 text-xs text-ink-faint">
            {rich(t, "golive.streamInfo.youtubeNote", {
              titulo: (
                <strong className="text-ink-muted">
                  {t("golive.streamInfo.title")}
                </strong>
              ),
            })}
          </p>
        </>
      )}
    </Card>
  );
}
