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
    <div className="space-y-3">
      <p className="text-xs text-ink-faint">
        {t("settings.hotkey.desktop.desc")}
      </p>
      <div className="flex flex-wrap gap-2">
        {!status?.active && (
          <Button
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
        <p className="text-xs text-ink-faint">
          {t("settings.hotkey.desktop.systemSettings")}
        </p>
      )}
      <details className="text-sm text-ink-muted">
        <summary className="cursor-pointer">
          {t("settings.hotkey.desktop.manual")}
        </summary>
        <p className="mt-2 text-xs text-ink-faint">
          {t("settings.hotkey.desktop.manualHelp")}
        </p>
        <ul className="mt-2 space-y-1">
          {shortcuts.map(({ action, label }) => (
            <li key={action} className="flex flex-wrap gap-x-2">
              <span>{t(label)}</span>
              <code data-selectable>
                corneta --shortcut-action {COMMANDS[action]}
              </code>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
