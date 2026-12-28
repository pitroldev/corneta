import { withPanelColor } from "../../lib/channelPlaces";
import { useT } from "../../lib/i18n";
import type { AppSettings } from "../../lib/types";
import type { Surface } from "../../overlay/look";
import { wornLook } from "../../overlay/settings";
import { ColorRow } from "./ColorRow";

/** The colour of the channel, on every overlay at once. */
export function ChannelColor({
  surface,
  settings,
  setSettings,
  sketch,
}: {
  surface: Surface;
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  /** Shows a colour on the picture before it is chosen. */
  sketch: (patch: Partial<AppSettings> | null) => void;
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t("overlays.color")}
      className="flex items-center gap-2.5"
    >
      <span className="mr-1 text-sm font-semibold text-ink-muted">
        {t("overlays.color")}
      </span>
      <ColorRow
        value={wornLook(settings, surface).accent}
        onPreview={(hex) => sketch(hex ? withPanelColor(settings, hex) : null)}
        onChange={(hex) => setSettings(withPanelColor(settings, hex))}
      />
    </div>
  );
}
