import { Plus } from "lucide-react";
import { Popup } from "../../components/Popup";
import { Tooltip } from "../../components/Tooltip";
import { I18nProvider, useI18n } from "../../lib/i18n";
import { cn } from "../../lib/utils";
import { inkOn } from "../../overlay/color";
import { colorName } from "../../overlay/surprise";
import { ColorPicker } from "../chat/look/ColorPicker";
import { Swatch } from "../chat/look/controls";

const COLORS = [
  "#ffb323",
  "#ff4fa3",
  "#7c5cff",
  "#2fd6c3",
  "#ff5a36",
  "#f4ead6",
];

/** The colours of a channel: six ready ones and any other. */
export function ColorRow({
  value,
  onPreview,
  onChange,
  size = "size-8",
}: {
  /** Undefined while none was chosen. */
  value: string | undefined;
  /** Every colour while dragging; null means the drag was given up. */
  onPreview: (hex: string | null) => void;
  onChange: (hex: string) => void;
  size?: string;
}) {
  const { t, locale } = useI18n();
  const own = value !== undefined && !COLORS.includes(value);
  const other = t("chat.look.color.own");
  return (
    <>
      {COLORS.map((color) => (
        <Swatch
          key={color}
          label={t(`chat.color.${colorName(color)}`)}
          background={color}
          on={color === value}
          className={size}
          onClick={() => onChange(color)}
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
                own ? `${other}: ${t(`chat.color.${colorName(value)}`)}` : other
              }
              {...props}
              className={cn(
                "grid place-items-center rounded-md border-2 border-border bg-surface-3 transition-transform hover:scale-110",
                size,
                own && "outline-3 outline-offset-2 outline-ink",
              )}
              style={own ? { background: value, color: inkOn(value) } : {}}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </Tooltip>
        )}
      >
        <I18nProvider language={locale} scope="look">
          <ColorPicker
            value={value ?? COLORS[0]!}
            onPreview={onPreview}
            onChange={(hex) => {
              onPreview(null);
              onChange(hex);
            }}
          />
        </I18nProvider>
      </Popup>
    </>
  );
}
