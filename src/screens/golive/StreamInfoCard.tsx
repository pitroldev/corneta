import { useEffect, useId, useState } from "react";
import {
  ACCOUNT_PLATFORMS,
  accountProvider,
  isAccountPlatform,
} from "../../platforms";
import { AnimatePresence, m } from "framer-motion";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  LogIn,
  Megaphone,
} from "lucide-react";
import { api } from "../../lib/api";
import type { StreamInfoResult } from "../../lib/api/types";
import {
  CATEGORY_SEARCH_DEBOUNCE_MS,
  moveHighlight,
  shouldSearchCategory,
} from "../../lib/categorySearch";
import { afterSending, changeOwn, ownFor } from "../../lib/streamInfo";
import type { CategorySuggestion } from "../../lib/types";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { cn, errMsg } from "../../lib/utils";
import { useT } from "../../lib/i18n";
import { Button, Card, Input, PlatformGlyph } from "../../components/ui";
import { Select } from "../../components/Select";
import { OwnStreamInfo } from "./OwnStreamInfo";
import { OptionCheck } from "./parts";

const accountName = (id: string) => accountProvider(id)?.name ?? id;

/** Title and category for every signed-in platform, what only one of them shows, and the automatic YouTube broadcast options. */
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
    (p) => accountProvider(p)?.autoBroadcastSetting,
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
    StreamInfoResult
  > | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const listId = useId();
  const [applied, setApplied] = useState(() => ({
    title: title.trim(),
    game: game.trim(),
    overrides: settings.streamOverrides,
  }));
  const own = ownFor(settings.streamOverrides, targets);
  const pending =
    title.trim() !== applied.title ||
    game.trim() !== applied.game ||
    JSON.stringify(own) !== JSON.stringify(ownFor(applied.overrides, targets));
  const canSend =
    !!title.trim() || !!game.trim() || Object.keys(own).length > 0;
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
      overrides: settings.streamOverrides,
    });
    setTitleLocal(settings.streamTitle ?? "");
    setGame(settings.streamCategory ?? "");
    setResults(null);
    setQuery(null);
    setListOpen(false);
  }

  // Accepting the open game as the category sends it from outside this card.
  const savedGame = settings.streamCategory ?? "";
  const [knownGame, setKnownGame] = useState(savedGame);
  if (knownGame !== savedGame) {
    setKnownGame(savedGame);
    if (savedGame !== game.trim()) {
      setGame(savedGame);
      setApplied({ ...applied, game: savedGame });
    }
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
    // A field that just lost focus saved its text to the store, not to this render.
    const saved = () => useStore.getState().config!.settings.streamOverrides;
    const overrides = ownFor(saved(), targets);
    if (busy || (!canSend && Object.keys(overrides).length === 0)) return;
    persistTitle();
    persistGame();
    setListOpen(false);
    setBusy(true);
    setResults(null);
    try {
      const r = await api.setStreamInfo({
        title: title.trim() || undefined,
        category: game.trim() || undefined,
        overrides,
      });
      setResults(r);
      const sent = Object.keys(r).filter((id) => r[id].ok);
      const total = Object.keys(r).length;
      setSettings({
        streamOverrides: afterSending(saved(), sent.filter(isAccountPlatform)),
      });
      if (sent.length < total) {
        toast.error(t("golive.streamInfo.partial", { ok: sent.length, total }));
        return;
      }
      setApplied({
        title: title.trim(),
        game: game.trim(),
        overrides: saved(),
      });
      const now = sent.filter((id) => !r[id].later).length;
      toast.success(
        now > 0
          ? t("golive.streamInfo.applied", { n: now })
          : t("golive.streamInfo.saved"),
      );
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
            {t("golive.streamInfo.subtitle")}{" "}
            {pending && (
              <span
                role="status"
                className="inline-block text-xs font-bold text-warn"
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
              <PlatformGlyph id={p} size={14} /> {accountName(p)}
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
          onKeyDown={(e) => e.key === "Enter" && void apply()}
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
                } else void apply();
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
                    title={s.platforms.map(accountName).join(", ")}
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
          disabled={busy || !canSend}
        >
          {t("golive.streamInfo.apply")}
        </Button>
      </div>
      <OwnStreamInfo
        key={activeProfileId}
        platforms={targets}
        title={title.trim()}
        overrides={settings.streamOverrides}
        onChange={(platform, change) => {
          const { streamOverrides } = useStore.getState().config!.settings;
          setSettings({
            streamOverrides: changeOwn(streamOverrides, platform, change),
          });
          setResults(null);
        }}
        onSubmit={() => void apply()}
      />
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
                  ) : r.later ? (
                    <Clock className="size-3.5 shrink-0 text-ink-muted" />
                  ) : (
                    <Check
                      className="size-3.5 shrink-0 text-ok"
                      strokeWidth={2.6}
                    />
                  )}
                  <span className="shrink-0 font-semibold">
                    {accountName(p)}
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
                  {r.later && (
                    <span className="min-w-0 break-words text-ink-muted">
                      · {t("golive.streamInfo.later")}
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
            {t("golive.streamInfo.youtubeNote")}
          </p>
        </>
      )}
    </Card>
  );
}
