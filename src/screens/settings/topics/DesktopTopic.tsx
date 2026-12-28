import { api } from "../../../lib/api";
import { useHasTray } from "../../../lib/desktop";
import { useT } from "../../../lib/i18n";
import { AUTOSTART_NAME } from "../../../lib/settingsLines";
import { useStore } from "../../../lib/store";
import { toast } from "../../../lib/toast";
import { errMsg } from "../../../lib/utils";
import { SettingToggle } from "../SettingPrimitives";

/** `x11` is whether Corneta opens through X11, or `null` where that is no choice. */
export function DesktopTopic({ x11 }: { x11: boolean | null }) {
  const t = useT();
  const minimizeToTray = useStore((s) => s.config!.settings.minimizeToTray);
  const autostart = useStore((s) => s.config!.settings.autostart);
  const setSettings = useStore((s) => s.setSettings);
  const hasTray = useHasTray();
  return (
    <>
      <SettingToggle
        id="system.tray"
        title={t("settings.system.tray.title")}
        desc={t(
          hasTray
            ? "settings.system.tray.desc"
            : "settings.system.tray.missing",
        )}
        checked={minimizeToTray}
        onChange={(on) => setSettings({ minimizeToTray: on })}
      />
      <SettingToggle
        id="system.autostart"
        title={t(AUTOSTART_NAME)}
        desc={hasTray && t("settings.system.autostart.desc")}
        checked={autostart}
        onChange={(on) => setSettings({ autostart: on })}
      />
      {x11 !== null && (
        <SettingToggle
          id="system.x11"
          title={t("settings.system.x11.title")}
          desc={t("settings.system.x11.desc")}
          checked={x11}
          onChange={(on) =>
            void api
              .openThroughX11(on)
              .catch((error: unknown) => toast.error(errMsg(error)))
          }
        />
      )}
    </>
  );
}
