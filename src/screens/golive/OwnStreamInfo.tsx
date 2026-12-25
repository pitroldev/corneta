import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { api } from "../../lib/api";
import { useI18n, useT } from "../../lib/i18n";
import { addTag, suggestTags } from "../../lib/streamInfo";
import { toast } from "../../lib/toast";
import type { PlatformStreamInfo, StreamOverrides } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import {
  accountProvider,
  type AccountPlatform,
  type AccountProviderSpec,
} from "../../platforms";
import { Input, PlatformGlyph } from "../../components/ui";

/** Title, tags and cover for one platform at a time; what is left alone follows the shared title. */
export function OwnStreamInfo({
  platforms,
  title,
  overrides,
  onChange,
  onSubmit,
}: {
  platforms: AccountPlatform[];
  /** The shared title, shown where a platform has none of its own. */
  title: string;
  overrides: StreamOverrides;
  onChange: (platform: AccountPlatform, change: PlatformStreamInfo) => void;
  onSubmit: () => void;
}) {
  const t = useT();
  const panelId = useId();
  const [open, setOpen] = useState<AccountPlatform | null>(null);
  const shown = platforms.find((id) => id === open);
  const provider = shown && accountProvider(shown);
  return (
    <div className="mt-2.5 rounded-lg border border-border-soft bg-surface-2 p-3">
      <div
        role="group"
        aria-label={t("golive.own.label")}
        className="flex flex-wrap items-center gap-2"
      >
        <span className="mr-1 text-xs font-bold uppercase tracking-wide text-ink-faint">
          {t("golive.own.label")}
        </span>
        {platforms.map((id) => {
          const on = id === shown;
          return (
            <button
              key={id}
              type="button"
              aria-expanded={on}
              aria-controls={on ? panelId : undefined}
              onClick={() => setOpen(on ? null : id)}
              className={cn(
                "flex h-9 items-center gap-2 rounded-md px-3 text-sm font-bold transition-colors",
                on
                  ? "bg-brass text-brass-ink"
                  : "bg-surface-3 text-ink-muted hover:text-ink",
              )}
            >
              <PlatformGlyph id={id} size={18} /> {accountProvider(id)!.name}
              {overrides[id] && (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      "size-2 rounded-full",
                      on ? "bg-brass-ink" : "bg-brass",
                    )}
                  />
                  <span className="sr-only">{t("golive.own.has")}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {provider && (
          <m.div
            key={provider.id}
            id={panelId}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            // The padding leaves room for the focus ring the animation would cut.
            className="-mx-1.5 -mb-1.5 overflow-hidden px-1.5 pb-1.5"
          >
            <div className="flex gap-4 pt-3">
              {provider.streamInfo.cover && (
                <CoverField
                  name={overrides[provider.id]?.cover}
                  onChange={(cover) => onChange(provider.id, { cover })}
                />
              )}
              <div
                className={cn(
                  "grid min-w-0 flex-1 content-start gap-3",
                  provider.streamInfo.tags &&
                    "@min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]",
                )}
              >
                <TitleField
                  provider={provider}
                  shared={title}
                  own={overrides[provider.id]?.title ?? ""}
                  onChange={(own) => onChange(provider.id, { title: own })}
                  onSubmit={onSubmit}
                />
                {provider.streamInfo.tags && (
                  <TagsField
                    platform={provider.id}
                    limits={provider.streamInfo.tags}
                    own={overrides[provider.id]?.tags}
                    elsewhere={platforms.flatMap(
                      (id) => (id !== provider.id && overrides[id]?.tags) || [],
                    )}
                    onChange={(tags) => onChange(provider.id, { tags })}
                  />
                )}
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Label({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-faint"
    >
      {children}
    </label>
  );
}

function TitleField({
  provider,
  shared,
  own,
  onChange,
  onSubmit,
}: {
  provider: AccountProviderSpec;
  shared: string;
  own: string;
  onChange: (title: string) => void;
  onSubmit: () => void;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const [title, setTitle] = useState(own);
  const commit = () => {
    if (title.trim() !== own) onChange(title);
  };
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>
        {t("golive.own.title", {
          platform: locale === "pt-BR" ? provider.pt.of : provider.name,
        })}
      </Label>
      <Input
        id={id}
        spellCheck
        value={title}
        maxLength={provider.streamInfo.titleMax}
        placeholder={shared || t("golive.streamInfo.title")}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          commit();
          onSubmit();
        }}
      />
      <p className="mt-1.5 text-xs text-ink-faint">
        {t("golive.own.title.empty")}
      </p>
    </div>
  );
}

function TagsField({
  platform,
  limits,
  own,
  elsewhere,
  onChange,
}: {
  platform: AccountPlatform;
  limits: NonNullable<AccountProviderSpec["streamInfo"]["tags"]>;
  own: string[] | undefined;
  /** Tags already chosen for the other platforms. */
  elsewhere: string[];
  onChange: (tags: string[]) => void;
}) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState("");
  // The platform's list, null when it cannot be read; an update replaces all of it.
  const [there, setThere] = useState<string[] | null>();
  const unset = own === undefined;
  useEffect(() => {
    if (!unset) return;
    let current = true;
    api.streamTags(platform).then(
      (tags) => current && setThere(tags),
      () => current && setThere(null),
    );
    return () => {
      current = false;
    };
  }, [platform, unset]);
  const tags = own ?? there ?? [];
  const reading = unset && there === undefined;
  const full = tags.length >= limits.max;

  const add = (raw: string) => {
    const next = raw
      .split(",")
      .reduce((list, tag) => addTag(list, tag, limits), tags);
    setDraft("");
    if (next !== tags) onChange(next);
  };
  const suggested = suggestTags(tags, [
    ...elsewhere,
    t("golive.own.tags.language"),
    t("golive.own.tags.noSpoilers"),
    t("golive.own.tags.first"),
  ]).slice(0, 3);

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id}>{t("golive.own.tags")}</Label>
        <span className="text-xs tabular-nums text-ink-faint">
          {tags.length}/{limits.max}
        </span>
      </div>
      <Input
        id={id}
        value={draft}
        disabled={reading || full}
        placeholder={
          reading ? t("golive.own.tags.reading") : t("golive.own.tags.add")
        }
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft && add(draft)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          add(draft);
        }}
      />
      {!reading && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-brass pl-2.5 pr-1 text-xs font-bold text-brass-ink"
            >
              {tag}
              <button
                type="button"
                aria-label={t("golive.own.tags.remove", { tag })}
                onClick={() => onChange(tags.filter((other) => other !== tag))}
                className="grid size-5 place-items-center rounded-sm hover:bg-brass-ink/15"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {!full &&
            suggested.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-label={t("golive.own.tags.suggest", { tag })}
                onClick={() => add(tag)}
                className="inline-flex h-7 items-center gap-1 rounded-md border-2 border-dashed border-border px-2 text-xs font-semibold text-ink-muted hover:border-brass hover:text-ink"
              >
                <Plus className="size-3.5" /> {tag}
              </button>
            ))}
        </div>
      )}
      {unset && there === null && (
        <p role="status" className="mt-1.5 text-xs text-warn">
          {t("golive.own.tags.unread")}
        </p>
      )}
    </div>
  );
}

function CoverField({
  name,
  onChange,
}: {
  name: string | undefined;
  onChange: (name: string | undefined) => void;
}) {
  const t = useT();
  const [picture, setPicture] = useState({ name: "", src: "" });
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (!name) return;
    let current = true;
    void api
      .streamCover(name)
      .catch(() => "")
      .then((src) => current && setPicture({ name, src }));
    return () => {
      current = false;
    };
  }, [name]);
  const src = name && picture.name === name ? picture.src : "";

  const pick = async () => {
    setPicking(true);
    try {
      const picked = await api.pickStreamCover();
      if (picked) onChange(picked);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setPicking(false);
    }
  };
  return (
    <div className="relative h-[104px] w-[185px] shrink-0">
      <button
        type="button"
        onClick={() => void pick()}
        disabled={picking}
        aria-label={t(
          src ? "golive.own.cover.change" : "golive.own.cover.pick",
        )}
        className={cn(
          "grid size-full place-items-center overflow-hidden rounded-md border-2 border-border text-xs font-bold text-ink-muted transition-colors hover:border-brass hover:text-ink",
          !src && "border-dashed",
        )}
      >
        {src ? (
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1">
            {picking ? (
              <Loader2 className="size-6 animate-spin text-brass" />
            ) : (
              <ImagePlus className="size-6 text-brass" />
            )}
            {t("golive.own.cover.pick")}
          </span>
        )}
      </button>
      {src && (
        <button
          type="button"
          aria-label={t("golive.own.cover.remove")}
          title={t("golive.own.cover.remove")}
          onClick={() => onChange(undefined)}
          className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-md bg-night/80 text-white hover:bg-night"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
