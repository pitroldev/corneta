import type { ComponentProps } from "react";
import { Slider } from "../../components/Slider";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { PopoutPanel } from "./PopoutPanel";
import { SwitchRow } from "./primitives";
import { SplitOptions } from "./SplitOptions";

/** What the floating window shows. */
export function PopoutDisplay({
  compact,
  onCompact,
  markButton,
  onMarkButton,
  onFontPreview,
  onAlertFontPreview,
  ...panel
}: {
  compact: boolean;
  onCompact: (on: boolean) => void;
  markButton: boolean;
  onMarkButton: (on: boolean) => void;
  onFontPreview: (size: number | null) => void;
  onAlertFontPreview: (size: number | null) => void;
} & Omit<ComponentProps<typeof PopoutPanel>, "children" | "title">) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const showsPanels =
    settings.chatPopoutSplit && settings.chatPopoutTab === "both";
  return (
    <PopoutPanel title={t("chat.config.tab.display")} {...panel}>
      {showsPanels && (
        <div className="mb-2 flex flex-col gap-1.5 border-b border-border-soft pb-2">
          <SplitOptions size="sm" />
        </div>
      )}
      <div className="grid gap-x-3 min-[360px]:grid-cols-[1fr_1.1fr]">
        {!compact && (
          <>
            <SwitchRow
              label={t("chat.display.emotes")}
              checked={settings.chatShowEmotes ?? true}
              onChange={(v) => setSettings({ chatShowEmotes: v })}
            />
            <SwitchRow
              label={t("chat.display.badges")}
              checked={settings.chatShowBadges ?? true}
              onChange={(v) => setSettings({ chatShowBadges: v })}
            />
          </>
        )}
        <SwitchRow
          label={t("chat.display.platform")}
          checked={settings.chatShowPlatform ?? true}
          onChange={(v) => setSettings({ chatShowPlatform: v })}
        />
        <SwitchRow
          label={t("chat.display.source")}
          checked={settings.chatShowSource ?? false}
          onChange={(v) => setSettings({ chatShowSource: v })}
        />
        <SwitchRow
          label={t("chat.display.timestamps")}
          checked={settings.chatShowTimestamps ?? false}
          onChange={(v) => setSettings({ chatShowTimestamps: v })}
        />
        <SwitchRow
          label={t("chat.display.viewers")}
          checked={settings.chatShowViewers ?? true}
          onChange={(v) => setSettings({ chatShowViewers: v })}
        />
        <SwitchRow
          label={t("chat.popout.compact")}
          checked={compact}
          onChange={onCompact}
        />
        <SwitchRow
          label={t("chat.markMoment")}
          checked={markButton}
          onChange={onMarkButton}
        />
      </div>
      {compact && (
        <p className="pb-1 text-xs text-ink-faint">{t("chat.compactHint")}</p>
      )}
      {(
        [
          ["chatFontSize", "chatFont", onFontPreview],
          ["alertFontSize", "alertFont", onAlertFontPreview],
        ] as const
      ).map(([key, name, onPreview]) => (
        <div key={key} className="flex min-h-9 items-center gap-3">
          <span className="shrink-0 font-semibold text-ink-muted">
            {t(`chat.popout.${name}`)}
          </span>
          <Slider
            className="ml-auto max-w-44 flex-1"
            value={settings[key] ?? 14}
            min={8}
            max={44}
            onChange={(size) => setSettings({ [key]: size })}
            onPreview={onPreview}
            suffix="px"
            aria-label={t(`chat.display.${key}`)}
          />
        </div>
      ))}
    </PopoutPanel>
  );
}
