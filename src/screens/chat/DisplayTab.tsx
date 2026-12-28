import { AtSign, BadgeCheck, Clock, Eye, Smile, Tv2 } from "lucide-react";
import type { ChatView } from "../../components/ChatFeed";
import { Slider } from "../../components/Slider";
import { IS_TAURI } from "../../lib/api";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { PopoutPicture } from "./PopoutPicture";
import { SwitchRow, ToggleRow } from "./primitives";
import { splitAlerts, SplitOptions } from "./SplitOptions";

/** What each message shows, the size of the letters and the shape of the floating window. */
export function DisplayTab({
  view,
  channelLocked,
  onFontPreview,
  onAlertFontPreview,
}: {
  view: ChatView;
  /** Two channels of one platform always show which one a message came from. */
  channelLocked: boolean;
  onFontPreview: (size: number | null) => void;
  onAlertFontPreview: (size: number | null) => void;
}) {
  const t = useT();
  const settings = useStore((s) => s.config!.settings);
  const setSettings = useStore((s) => s.setSettings);
  const split = settings.chatPopoutSplit ?? false;
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-faint">
          {t("chat.display.section")}
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <ToggleRow
            icon={Smile}
            label={t("chat.display.emotes")}
            hint={t("chat.display.emotes.hint")}
            checked={view.emotes}
            onChange={(v) => setSettings({ chatShowEmotes: v })}
          />
          <ToggleRow
            icon={BadgeCheck}
            label={t("chat.display.badges")}
            hint={t("chat.display.badges.hint")}
            checked={view.badges}
            onChange={(v) => setSettings({ chatShowBadges: v })}
          />
          <ToggleRow
            icon={Tv2}
            label={t("chat.display.platform")}
            hint={t("chat.display.platform.hint")}
            checked={view.platform}
            onChange={(v) => setSettings({ chatShowPlatform: v })}
          />
          <ToggleRow
            icon={AtSign}
            label={t("chat.display.source")}
            hint={t("chat.display.source.hint")}
            checked={view.source}
            disabled={channelLocked}
            onChange={(v) => setSettings({ chatShowSource: v })}
          />
          <ToggleRow
            icon={Clock}
            label={t("chat.display.timestamps")}
            hint={t("chat.display.timestamps.hint")}
            checked={view.timestamps}
            onChange={(v) => setSettings({ chatShowTimestamps: v })}
          />
          <ToggleRow
            icon={Eye}
            label={t("chat.display.viewers")}
            hint={t("chat.display.viewers.hint")}
            checked={settings.chatShowViewers ?? true}
            onChange={(v) => setSettings({ chatShowViewers: v })}
          />
        </div>
        <LetterSize
          label={t("chat.display.chatFontSize")}
          value={settings.chatFontSize ?? 14}
          onChange={(v) => setSettings({ chatFontSize: v })}
          onPreview={onFontPreview}
        />
        <LetterSize
          label={t("chat.display.alertFontSize")}
          value={settings.alertFontSize ?? 14}
          onChange={(v) => setSettings({ alertFontSize: v })}
          onPreview={onAlertFontPreview}
        />
      </section>
      {IS_TAURI && (
        <section className="flex items-start justify-between gap-6 border-t border-border-soft pt-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-ink-faint">
              {t("chat.display.popout.section")}
            </h4>
            <SwitchRow
              label={t("chat.popout.split")}
              checked={split}
              onChange={(on) => setSettings(splitAlerts(on))}
            />
            {split && <SplitOptions />}
          </div>
          <PopoutPicture
            split={split}
            layout={settings.chatBothLayout ?? "auto"}
            alertsFirst={settings.chatBothAlertsFirst ?? false}
          />
        </section>
      )}
    </div>
  );
}

function LetterSize({
  label,
  value,
  onChange,
  onPreview,
}: {
  label: string;
  value: number;
  onChange: (size: number) => void;
  onPreview: (size: number | null) => void;
}) {
  return (
    <div className="mt-3 flex items-center gap-3">
      <span className="shrink-0 text-sm font-semibold text-ink-muted">
        {label}
      </span>
      <Slider
        className="ml-auto max-w-52 flex-1"
        value={value}
        min={8}
        max={44}
        onChange={onChange}
        onPreview={onPreview}
        suffix="px"
        aria-label={label}
      />
    </div>
  );
}
