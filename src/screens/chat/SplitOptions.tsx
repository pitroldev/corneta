import { Choice } from "../../components/Choice";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import type { AppSettings } from "../../lib/types";
import { SwitchRow } from "./primitives";

/** The floating window with the alerts in a panel of their own, or among the messages. */
export const splitAlerts = (on: boolean): Partial<AppSettings> => ({
  chatPopoutSplit: on,
  // Both panels are only on the screen while the window shows the chat and the alerts.
  ...(on && { chatPopoutTab: "both" as const }),
});

/** How the two panels sit next to each other. */
export function SplitOptions({ size }: { size?: "sm" | "md" }) {
  const t = useT();
  const layout = useStore((s) => s.config?.settings.chatBothLayout ?? "auto");
  const alertsFirst = useStore(
    (s) => s.config?.settings.chatBothAlertsFirst ?? false,
  );
  const setSettings = useStore((s) => s.setSettings);
  return (
    <>
      <Choice
        label={t("chat.popout.bothLayout.arrangement")}
        value={layout}
        options={(["auto", "col", "row"] as const).map((value) => ({
          value,
          label: t(`chat.popout.bothLayout.${value}`),
        }))}
        onChange={(chatBothLayout) => setSettings({ chatBothLayout })}
        size={size}
      />
      {layout === "auto" && (
        <p className="text-xs text-ink-faint">
          {t("chat.popout.bothLayout.auto.hint")}
        </p>
      )}
      <SwitchRow
        label={t("chat.popout.alertsFirst")}
        checked={alertsFirst}
        onChange={(chatBothAlertsFirst) => setSettings({ chatBothAlertsFirst })}
      />
    </>
  );
}
