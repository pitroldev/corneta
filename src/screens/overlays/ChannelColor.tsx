import { Plus } from "lucide-react";
import { Popup } from "../../components/Popup";
import { Tooltip } from "../../components/Tooltip";
import { I18nProvider, useI18n } from "../../lib/i18n";
import { withChannelColor } from "../../lib/overlayStyles";
import type { AppSettings } from "../../lib/types";
import { cn } from "../../lib/utils";
import { inkOn } from "../../overlay/color";
import type { Surface } from "../../overlay/look";
import { wornLook } from "../../overlay/settings";
import { colorName } from "../../overlay/surprise";
import { ColorPicker } from "../chat/look/ColorPicker";
import { Swatch } from "../chat/look/controls";

const COLORS = ["#ffb323", "#ff4fa3", "#7c5cff", "#2fd6c3", "#ff5a36"];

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
  const { t, locale } = useI18n();
  const { accent } = wornLook(settings, surface);
  const own = !COLORS.includes(accent);
  const other = t("chat.look.color.own");
  return (
    <div
      role="group"
      aria-label={t("overlays.color")}
      className="flex items-center gap-2.5"
    >
      <span className="mr-1 text-sm font-semibold text-ink-muted">
        {t("overlays.color")}
      </span>
      {COLORS.map((color) => (
        <Swatch
          key={color}
          label={t(`chat.color.${colorName(color)}`)}
          background={color}
          on={color === accent}
          onClick={() => setSettings(withChannelColor(settings, color))}
        />
      ))}
      <Popup
        label={other}
        align="start"
        className="w-64 border-0 bg-transparent p-0"
        trigger={(props) => (
          <Tooltip content={other}>
            <button
              type="button"
              aria-label={
                own
                  ? `${other}: ${t(`chat.color.${colorName(accent)}`)}`
                  : other
              }
              {...props}
              className={cn(
                "grid size-8 place-items-center rounded-md border-2 border-border bg-surface-3 transition-transform hover:scale-110",
                own && "outline-3 outline-offset-2 outline-ink",
              )}
              style={own ? { background: accent, color: inkOn(accent) } : {}}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </Tooltip>
        )}
      >
        <I18nProvider language={locale} scope="look">
          <ColorPicker
            value={accent}
            onPreview={(hex) =>
              sketch(hex ? withChannelColor(settings, hex) : null)
            }
            onChange={(hex) => {
              sketch(null);
              setSettings(withChannelColor(settings, hex));
            }}
          />
        </I18nProvider>
      </Popup>
    </div>
  );
}
