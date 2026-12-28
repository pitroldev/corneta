import { X } from "lucide-react";
import { useRef, useState } from "react";
import { Keys } from "../../components/Keys";
import { IconButton } from "../../components/ui";
import { api } from "../../lib/api";
import { rich, useT } from "../../lib/i18n";
import { useKeyTips } from "../../lib/keyTips";
import {
  shortcutErrorKey,
  shortcutKeys,
  shortcuts,
  takenByAnother,
  type AppShortcut,
} from "../../lib/shortcuts";
import { useStore } from "../../lib/store";
import { BIGGER_TEXT_KEYS } from "../../lib/textSize";
import { toast } from "../../lib/toast";
import { DesktopShortcutSettings } from "./DesktopShortcutSettings";
import { ShortcutCapture } from "./ShortcutCapture";

/** Every global shortcut, each one to be chosen right there. */
export function ShortcutList({
  gameChat,
  idPrefix = "",
}: {
  /** Adds the two shortcuts of the chat over a game. */
  gameChat: boolean;
  /** For the list that may open over the one in the settings. */
  idPrefix?: string;
}) {
  const byDesktop = useKeyTips((s) => s.byDesktop);
  const all = shortcuts(gameChat);
  return byDesktop ? (
    <DesktopShortcutSettings shortcuts={all} />
  ) : (
    <AppShortcuts shortcuts={all} idPrefix={idPrefix} />
  );
}

function AppShortcuts({
  shortcuts: all,
  idPrefix,
}: {
  shortcuts: readonly AppShortcut[];
  idPrefix: string;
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

  return (
    <ul>
      {all.map((shortcut) => {
        const id = `${idPrefix}shortcut-${shortcut.action}`;
        const value = settings[shortcut.key];
        return (
          <li
            key={id}
            data-setting-row
            className="flex min-h-[54px] items-center gap-3 border-t border-border-soft py-2 first:border-t-0 [@media(max-height:719px)]:min-h-[46px] [@media(max-height:719px)]:py-1"
          >
            <span
              id={id}
              tabIndex={-1}
              className="min-w-0 flex-1 text-[15px] font-semibold outline-none"
            >
              {t(shortcut.label)}
            </span>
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
          </li>
        );
      })}
    </ul>
  );
}

/** The keys that work inside Corneta and are the same for everyone. */
export function KeyHints() {
  const t = useT();
  return (
    <ul className="flex flex-col gap-x-5 gap-y-2 rounded-md bg-surface-2 px-3.5 py-3 text-sm text-ink-muted [@media(max-height:719px)]:flex-row [@media(max-height:719px)]:flex-wrap">
      <li>
        {rich(t, "components.shortcuts.hold", {
          keys: <Keys keys={shortcutKeys("Alt")} className="mx-0.5" />,
        })}
      </li>
      <li>
        {rich(t, "components.shortcuts.textSize", {
          keys: <Keys keys={BIGGER_TEXT_KEYS} className="mr-0.5" />,
        })}
      </li>
      <li>
        {rich(t, "components.shortcuts.open", {
          keys: <Keys keys={["?"]} className="mr-0.5" />,
        })}
      </li>
    </ul>
  );
}
