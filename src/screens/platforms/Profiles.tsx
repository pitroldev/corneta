import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Choice } from "../../components/Choice";
import { MenuItem, MenuNote, Popup } from "../../components/Popup";
import { Button, IconButton, Input } from "../../components/ui";
import { isComposing } from "../../lib/composing";
import { useI18n, useT } from "../../lib/i18n";
import { holdSecrets, sayDeleted } from "../../lib/removal";
import { ignoreSecondClick } from "../../lib/secondClick";
import { useStore } from "../../lib/store";
import type { Profile } from "../../lib/types";

/** Copies what is on the screen to a profile of its own and goes to it. */
export function useCreateProfile(onCreated: () => void) {
  const t = useT();
  const addProfile = useStore((s) => s.addProfile);
  return () => {
    addProfile((n) => t("platforms.profile.defaultNew", { n }));
    onCreated();
  };
}

/** Picks the set of platforms of today. With a single profile there is nothing to pick. */
export function ProfilePicker({
  naming,
  onNaming,
}: {
  naming: boolean;
  onNaming: (on: boolean) => void;
}) {
  const { t, tp } = useI18n();
  const profiles = useStore((s) => s.config!.profiles);
  const activeId = useStore((s) => s.config!.activeProfileId);
  const loadProfile = useStore((s) => s.loadProfile);
  const removeProfile = useStore((s) => s.removeProfile);
  const create = useCreateProfile(() => onNaming(true));
  const bar = useRef<HTMLDivElement>(null);
  const wasNaming = useRef(naming);
  useEffect(() => {
    if (
      wasNaming.current &&
      !naming &&
      document.activeElement === document.body
    )
      bar.current
        ?.querySelector<HTMLElement>('[aria-checked="true"]')
        ?.focus({ preventScroll: true });
    wasNaming.current = naming;
  }, [naming]);

  const active = profiles.find((one) => one.id === activeId);
  if (!active || profiles.length < 2) return null;
  const nameOf = (one: Profile) => one.name || t("platforms.profile.untitled");
  const remove = () => {
    const bringBack = removeProfile(active.id);
    if (!bringBack) return;
    ignoreSecondClick();
    const secrets = holdSecrets(
      active.targets.filter(({ hasKey }) => hasKey).map(({ id }) => id),
    );
    sayDeleted(
      t,
      nameOf(active),
      () => {
        secrets.keep();
        bringBack();
      },
      { forGood: secrets.forget },
    );
  };
  return (
    <div ref={bar} className="flex min-h-9 items-center gap-3">
      <span className="shrink-0 text-sm font-semibold text-ink-muted">
        {t("platforms.profile.label")}
      </span>
      {naming ? (
        <ProfileName
          key={active.id}
          profile={active}
          onDone={() => onNaming(false)}
        />
      ) : (
        <>
          <Choice
            size="sm"
            label={t("platforms.profile.label")}
            value={activeId}
            options={profiles.map((one) => ({
              value: one.id,
              label: <span className="max-w-48 truncate">{nameOf(one)}</span>,
              title: tp("platforms.profile.count", one.targets.length),
            }))}
            onChange={loadProfile}
          />
          <Popup
            menu
            align="start"
            label={t("platforms.profile.menu")}
            trigger={(props) => (
              <IconButton label={t("platforms.profile.menu")} {...props}>
                <MoreHorizontal className="size-5" />
              </IconButton>
            )}
          >
            <MenuItem icon={Pencil} onClick={() => onNaming(true)}>
              {t("platforms.profile.rename")}
            </MenuItem>
            <MenuItem icon={Plus} onClick={create}>
              {t("platforms.profile.new")}
            </MenuItem>
            <MenuItem icon={Trash2} danger onClick={remove}>
              {t("platforms.profile.delete")}
            </MenuItem>
            <MenuNote>{t("platforms.profile.about")}</MenuNote>
          </Popup>
        </>
      )}
    </div>
  );
}

function ProfileName({
  profile,
  onDone,
}: {
  profile: Profile;
  onDone: () => void;
}) {
  const t = useT();
  const renameProfile = useStore((s) => s.renameProfile);
  const [name, setName] = useState(profile.name);
  const over = useRef(false);
  const finish = (keep: boolean) => {
    // Leaving the field ends it too, also when Enter or Escape has just done it.
    if (over.current) return;
    over.current = true;
    const next = name.trim();
    if (keep && next && next !== profile.name) renameProfile(profile.id, next);
    onDone();
  };
  return (
    <>
      <Input
        // eslint-disable-next-line jsx-a11y/no-autofocus -- The streamer has just asked to name it.
        autoFocus
        className="h-9 max-w-64"
        aria-label={t("platforms.profile.name")}
        value={name}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (isComposing(event.nativeEvent)) return;
          if (event.key === "Enter") finish(true);
          if (event.key === "Escape") finish(false);
        }}
      />
      <Button size="sm" onClick={() => finish(true)}>
        {t("platforms.key.save")}
      </Button>
    </>
  );
}
