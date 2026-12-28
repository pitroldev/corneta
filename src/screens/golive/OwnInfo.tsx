import { useEffect, useId, useState } from "react";
import { Check, ImagePlus, Loader2, Plus, Send, X } from "lucide-react";
import { Choice } from "../../components/Choice";
import { Button, IconButton, Input } from "../../components/ui";
import { api } from "../../lib/api";
import { isComposing } from "../../lib/composing";
import { useI18n, useT } from "../../lib/i18n";
import { useLiveInfo, useWaitingInfo } from "../../lib/liveInfo";
import { useStore } from "../../lib/store";
import { addTag, changeOwn, suggestTags } from "../../lib/streamInfo";
import { toast } from "../../lib/toast";
import type { PlatformStreamInfo } from "../../lib/types";
import { cn, errMsg } from "../../lib/utils";
import {
  accountProvider,
  type AccountPlatform,
  type AccountProviderSpec,
} from "../../platforms";
import { useSavedText, useSendInfo } from "./InfoFields";

/** What only this platform shows: a title of its own, tags, cover and who may watch. */
export function OwnInfo({
  platform,
  onAir = false,
}: {
  platform: AccountPlatform;
  /** The changes go right away instead of with the next live. */
  onAir?: boolean;
}) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const waiting = useWaitingInfo().includes(platform);
  const busy = useLiveInfo((s) => s.busy);
  const send = useSendInfo();
  const provider = accountProvider(platform)!;
  const { streamInfo } = provider;
  const own = settings.streamOverrides[platform];
  const change = (part: PlatformStreamInfo) => {
    const { streamOverrides } = useStore.getState().config!.settings;
    setSettings({
      streamOverrides: changeOwn(streamOverrides, platform, part),
    });
  };
  const opensOwn = !!provider.autoBroadcastSetting && !onAir;
  return (
    <div className="flex gap-4">
      {streamInfo.cover && (
        <Cover name={own?.cover} onChange={(cover) => change({ cover })} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex gap-2">
          <OwnTitle
            provider={provider}
            shared={settings.streamTitle}
            own={own?.title ?? ""}
            onChange={(title) => change({ title })}
          />
          {onAir && waiting && (
            <Button
              variant="primary"
              className="h-11"
              loading={busy}
              onClick={() => void send([platform])}
            >
              {!busy && <Send className="size-4" />} {t("golive.info.send")}
            </Button>
          )}
        </div>
        {streamInfo.tags && (
          <Tags
            platform={platform}
            limits={streamInfo.tags}
            own={own?.tags}
            elsewhere={Object.entries(settings.streamOverrides).flatMap(
              ([id, info]) => (id !== platform && info?.tags) || [],
            )}
            onChange={(tags) => change({ tags })}
          />
        )}
        {opensOwn && settings.youtubeAutoLive && (
          <Choice
            size="sm"
            label={t("golive.own.who")}
            value={settings.youtubePrivacy}
            onChange={(youtubePrivacy) => setSettings({ youtubePrivacy })}
            options={[
              { value: "public", label: t("golive.own.who.public") },
              {
                value: "unlisted",
                label: t("golive.own.who.unlisted"),
                title: t("golive.own.who.unlisted.why"),
              },
              {
                value: "private",
                label: t("golive.own.who.private"),
                title: t("golive.own.who.private.why"),
              },
            ]}
          />
        )}
        {opensOwn && (
          <div className="flex flex-col gap-1.5">
            <Tick
              checked={settings.youtubeAutoLive}
              onChange={(youtubeAutoLive) => setSettings({ youtubeAutoLive })}
              label={t("golive.own.auto")}
              why={t("golive.own.auto.why")}
            />
            {settings.youtubeAutoLive && (
              <Tick
                checked={settings.youtubeMadeForKids}
                onChange={(youtubeMadeForKids) =>
                  setSettings({ youtubeMadeForKids })
                }
                label={t("golive.own.kids")}
                why={t("golive.own.kids.why")}
              />
            )}
          </div>
        )}
        {streamInfo.broadCategories && settings.streamCategory && (
          <p className="text-xs text-ink-muted">{t("golive.own.noGame")}</p>
        )}
      </div>
    </div>
  );
}

function Tick({
  checked,
  onChange,
  label,
  why,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  why: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-start gap-2.5 self-start rounded-sm py-1 text-left text-[13px] leading-5"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-[5px] border-2 transition-colors",
          checked
            ? "border-brass bg-brass text-brass-ink"
            : "border-border text-transparent",
        )}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="text-ink-muted">
        <strong className="font-semibold text-ink">{label}.</strong> {why}
      </span>
    </button>
  );
}

function OwnTitle({
  provider,
  shared,
  own,
  onChange,
}: {
  provider: AccountProviderSpec;
  /** The title everybody gets, shown while this platform has none of its own. */
  shared: string;
  own: string;
  onChange: (title: string) => void;
}) {
  const { t, locale } = useI18n();
  const title = useSavedText(own, onChange);
  return (
    <Input
      spellCheck
      aria-label={t("golive.own.title", {
        platform: locale === "pt-BR" ? provider.pt.of : provider.name,
      })}
      value={title.text}
      maxLength={provider.streamInfo.titleMax}
      placeholder={shared || t("golive.info.title.empty")}
      onChange={(e) => title.setText(e.target.value)}
      onBlur={() => title.commit()}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !isComposing(e.nativeEvent)) title.commit();
      }}
    />
  );
}

const TAG =
  "inline-flex h-8 items-center gap-1 rounded-md text-[13px] font-semibold";

function Tags({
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
  if (unset && there === undefined)
    return (
      <p className="flex h-8 items-center gap-2 text-[13px] text-ink-muted">
        <Loader2 className="size-4 animate-spin" />
        {t("golive.own.tags.reading")}
      </p>
    );

  const tags = own ?? there ?? [];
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
    <div role="group" aria-labelledby={id}>
      <span id={id} className="sr-only">
        {t("golive.own.tags")}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <span key={tag} className={cn(TAG, "bg-surface-3 pl-3 text-ink")}>
            {tag}
            <button
              type="button"
              aria-label={t("golive.own.tags.remove", { tag })}
              onClick={() => onChange(tags.filter((other) => other !== tag))}
              className="grid size-8 place-items-center rounded-md text-ink-faint hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        {!full && (
          <>
            <input
              value={draft}
              aria-label={t("golive.own.tags.new")}
              placeholder={t("golive.own.tags.new")}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft && add(draft)}
              onKeyDown={(e) => {
                if (isComposing(e.nativeEvent)) return;
                if (e.key !== "Enter" && e.key !== ",") return;
                e.preventDefault();
                add(draft);
              }}
              className="h-8 w-28 rounded-md border-2 border-border bg-surface-2 px-2.5 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-brass"
            />
            {suggested.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-label={t("golive.own.tags.suggest", { tag })}
                onClick={() => add(tag)}
                className={cn(
                  TAG,
                  "px-2 text-ink-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                <Plus className="size-3.5 text-brass" /> {tag}
              </button>
            ))}
          </>
        )}
        <span className="ml-auto text-xs tabular-nums text-ink-faint">
          {tags.length}/{limits.max}
        </span>
      </div>
      {unset && there === null && (
        <p role="status" className="mt-1.5 text-xs text-warn">
          {t("golive.own.tags.unread")}
        </p>
      )}
    </div>
  );
}

function Cover({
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
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPicking(false);
    }
  };
  return (
    <div className="relative h-[88px] w-[156px] shrink-0">
      <button
        type="button"
        onClick={() => void pick()}
        disabled={picking}
        aria-label={t(
          src ? "golive.own.cover.change" : "golive.own.cover.pick",
        )}
        className="grid size-full place-items-center overflow-hidden rounded-md bg-surface-3 text-xs font-bold text-ink-muted transition-colors hover:text-ink"
      >
        {src ? (
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1.5">
            {picking ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ImagePlus className="size-5" />
            )}
            {t("golive.own.cover.pick")}
          </span>
        )}
      </button>
      {src && (
        <IconButton
          label={t("golive.own.cover.remove")}
          onClick={() => onChange(undefined)}
          className="absolute right-1 top-1 size-7 bg-night/80 text-white hover:bg-night hover:text-white"
        >
          <X className="size-4" />
        </IconButton>
      )}
    </div>
  );
}
