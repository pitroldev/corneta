import { lazy, Suspense, useMemo } from "react";
import { Button } from "../../components/ui";
import { defaultConfig } from "../../lib/factory";
import { I18nProvider, useI18n, useT } from "../../lib/i18n";
import { putStyle, styleRow, type StyleChoice } from "../../lib/overlayStyles";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { cn } from "../../lib/utils";
import { wear } from "../../overlay/edit";
import type { Surface } from "../../overlay/look";
import { PRESETS } from "../../overlay/presets";

const OverlayPreview = lazy(() => import("../chat/look/OverlayPreview"));

/** Every style is shown on the same settings, so the only difference between two cards is the style. */
const PLAIN = defaultConfig().settings;
const CARD = { x: 0, y: 0, width: 640, height: 320 };

interface Props {
  surface: Surface;
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  /** Opens the editor on the whole list. */
  onAll: () => void;
}

/** Ready-made styles for one overlay, with the one it wears marked. */
export function StyleRow(props: Props) {
  const { locale } = useI18n();
  return (
    // The names of the styles come with the editor's texts, a moment after the rest.
    <div className="min-h-[84px]">
      <I18nProvider language={locale} scope="look">
        <Styles {...props} />
      </I18nProvider>
    </div>
  );
}

function Styles({ surface, settings, setSettings, onAll }: Props) {
  const t = useT();
  const { choices, worn } = useMemo(
    () => styleRow(settings, surface),
    [settings, surface],
  );
  const put = ({ style }: StyleChoice) => {
    const { overlayLook, overlaySurfaceLooks } = settings;
    setSettings(putStyle(settings, surface, style));
    if (worn === "own")
      // Nothing else keeps what the streamer made by hand.
      toast.action(t("overlays.styles.changed"), t("look.undo"), () =>
        setSettings({ overlayLook, overlaySurfaceLooks }),
      );
  };
  return (
    <div className="flex items-stretch gap-2">
      <div
        role="group"
        aria-label={t("look.styles.ready")}
        className="grid min-w-0 flex-1 grid-cols-6 gap-2"
      >
        {choices.map((choice) => (
          <StyleButton
            key={choice.id}
            surface={surface}
            choice={choice}
            name={
              choice.name ??
              t(
                choice.preset
                  ? `look.preset.${choice.preset}`
                  : "overlays.styles.own",
              )
            }
            on={choice.id === worn}
            onPick={() => choice.id !== worn && put(choice)}
          />
        ))}
      </div>
      <Button variant="ghost" className="h-auto px-3" onClick={onAll}>
        {t("overlays.styles.all", { count: PRESETS.length })}
      </Button>
    </div>
  );
}

function StyleButton({
  surface,
  choice: { style },
  name,
  on,
  onPick,
}: {
  surface: Surface;
  choice: StyleChoice;
  name: string;
  on: boolean;
  onPick: () => void;
}) {
  const worn = useMemo(
    () => ({ ...PLAIN, ...wear(PLAIN, surface, style) }),
    [surface, style],
  );
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-md bg-[#2b3563] text-white transition-shadow",
        on
          ? "outline-2 outline-offset-2 outline-ink"
          : "hover:ring-2 hover:ring-ink-faint",
      )}
    >
      <span className="block w-full">
        <Suspense>
          <OverlayPreview
            surface={surface}
            settings={worn}
            region={CARD}
            card
          />
        </Suspense>
      </span>
      <span className="w-full truncate px-1.5 pb-1.5 text-center text-xs font-semibold">
        {name}
      </span>
    </button>
  );
}
