import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import type {
  DesktopShortcutOperation,
  DesktopShortcutStatus,
  ShortcutAction,
} from "../../lib/api/types";
import { useT } from "../../lib/i18n";
import {
  desktopShortcutLabels,
  desktopShortcutsEnabled,
  rememberDesktopShortcuts,
  shortcutErrorKey,
  type AppShortcut,
} from "../../lib/shortcuts";
import { toast } from "../../lib/toast";
import { SettingFold } from "./SettingPrimitives";

/** Matches the native `Action::desktop_id`. */
const COMMANDS: Record<ShortcutAction, string> = {
  toggleLive: "toggle-live",
  markMoment: "mark-moment",
  brb: "brb",
  counterUp: "counter-up",
  counterDown: "counter-down",
  gameChat: "game-chat",
  chatCorner: "chat-corner",
};

/** For a desktop that keeps the keys itself. */
export function DesktopShortcutSettings({
  shortcuts,
}: {
  shortcuts: readonly AppShortcut[];
}) {
  const t = useT();
  const [enabled, setEnabled] = useState(desktopShortcutsEnabled);
  const [status, setStatus] = useState<DesktopShortcutStatus>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    let open = true;
    void api
      .manageDesktopShortcuts("status", desktopShortcutLabels(t))
      .then((current) => {
        if (open) setStatus(current);
      })
      .catch(() => {
        if (open) setStatus({ active: false, canConfigure: false });
      });
    return () => {
      open = false;
    };
  }, [t]);

  async function manage(operation: DesktopShortcutOperation) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await api.manageDesktopShortcuts(
        operation,
        desktopShortcutLabels(t),
      );
      setStatus(result);
      if (operation === "enable" || operation === "disable") {
        rememberDesktopShortcuts(result.active);
        setEnabled(result.active);
      }
    } catch (error) {
      toast.error(t(shortcutErrorKey(error)));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <div
        data-setting-row
        className="border-t border-border-soft py-3 first:border-t-0"
      >
        <p
          id="shortcuts.desktop"
          tabIndex={-1}
          className="text-sm text-ink-muted outline-none"
        >
          {t("settings.hotkey.desktop.desc")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!status?.active && (
            <Button
              variant="primary"
              disabled={busy || !status}
              onClick={() => void manage("enable")}
            >
              {t("settings.hotkey.desktop.enable")}
            </Button>
          )}
          {status?.canConfigure && (
            <Button disabled={busy} onClick={() => void manage("configure")}>
              {t("settings.hotkey.desktop.configure")}
            </Button>
          )}
          {(status?.active || enabled) && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => void manage("disable")}
            >
              {t("settings.hotkey.desktop.disable")}
            </Button>
          )}
        </div>
        {status?.active && !status.canConfigure && (
          <p className="mt-2 text-[13px] text-ink-muted">
            {t("settings.hotkey.desktop.systemSettings")}
          </p>
        )}
      </div>
      <SettingFold title={t("settings.hotkey.desktop.manual")}>
        <p className="text-[13px] leading-snug text-ink-muted">
          {t("settings.hotkey.desktop.manualHelp")}
        </p>
        <ul className="mt-3 mb-4 space-y-2.5">
          {shortcuts.map(({ action, label }) => (
            <li key={action} className="text-sm">
              <span className="block font-semibold">{t(label)}</span>
              <code data-selectable className="text-xs text-ink-muted">
                corneta --shortcut-action {COMMANDS[action]}
              </code>
            </li>
          ))}
        </ul>
      </SettingFold>
    </>
  );
}
