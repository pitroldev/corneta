import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useT } from "../../../lib/i18n";
import {
  shortcutErrorKey,
  shortcuts,
  takenByAnother,
  type AppShortcut,
} from "../../../lib/shortcuts";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import { DesktopShortcutSettings } from "../DesktopShortcutSettings";
import { SettingNote, SettingRow } from "../SettingPrimitives";
import { ShortcutCapture } from "../ShortcutCapture";

/** `gameChat` adds the two shortcuts of the chat over a game. */
export function ShortcutsTopic({ gameChat }: { gameChat: boolean }) {
  const t = useT();
  const all = shortcuts(gameChat);
  const [byDesktop, setByDesktop] = useState<boolean>();
  useEffect(() => {
    let open = true;
    void api
      .usesDesktopShortcuts()
      .then((desktop) => {
        if (open) setByDesktop(desktop);
      })
      .catch(() => {
        if (open) setByDesktop(false);
      });
    return () => {
      open = false;
    };
  }, []);
  if (byDesktop === undefined) return null;
  return (
    <>
      {byDesktop ? (
        <DesktopShortcutSettings shortcuts={all} />
      ) : (
        <AppShortcuts shortcuts={all} />
      )}
      <SettingNote>{t("settings.hotkey.desc")}</SettingNote>
    </>
  );
}

function AppShortcuts({
  shortcuts: all,
}: {
  shortcuts: readonly AppShortcut[];
}) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const change = async ({ action, key }: AppShortcut, value: string) => {
    if (pending.current) return;
    if (takenByAnother(settings, all, key, value)) {
      toast.error(t("settings.hotkey.toast.inUse"));
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      await api.registerShortcut(value, action);
      setSettings({ [key]: value });
    } catch (error) {
      toast.error(t(shortcutErrorKey(error)));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return all.map((shortcut) => {
    const id = `shortcut-${shortcut.action}`;
    const value = settings[shortcut.key];
    return (
      <SettingRow key={id} id={id} title={t(shortcut.label)}>
        <div className="flex shrink-0 items-start gap-1">
          <ShortcutCapture
            labelledBy={id}
            value={value}
            disabled={busy}
            onChange={(next) => void change(shortcut, next)}
          />
          <IconButton
            label={t("components.shortcuts.clear", {
              action: t(shortcut.label),
            })}
            disabled={busy || !value}
            onClick={(event) => {
              // The button goes away with the shortcut; the one that sets it is next to it.
              event.currentTarget.parentElement
                ?.querySelector("button")
                ?.focus();
              void change(shortcut, "");
            }}
            className={value ? undefined : "invisible"}
          >
            <X className="size-4" aria-hidden />
          </IconButton>
        </div>
      </SettingRow>
    );
  });
}
