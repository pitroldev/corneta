import { Palette, Plus } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Button } from "../../components/ui";
import { useT } from "../../lib/i18n";
import type { AppSettings } from "../../lib/types";
import { inkOn } from "../../overlay/color";
import { change, follows, reset, setFollowing } from "../../overlay/edit";
import {
  fontById,
  fontStack,
  loadFonts,
  localFamily,
} from "../../overlay/fonts";
import type { Look, LookKey } from "../../overlay/options";
import { OTHER_SURFACES, wornLook } from "../../overlay/settings";
import { colorName } from "../../overlay/surprise";
import { Chip, Swatch, Switch } from "./look/controls";

const COLORS = ["#ffb323", "#ff4fa3", "#7c5cff", "#2fd6c3", "#ff5a36"];
const LETTERS = { base: "", round: "fredoka", pixel: "pixelify-sans" };
const FILLS: Record<"box" | "none" | "balloon" | "band", Look> = {
  box: { shape: "box" },
  none: { shape: "none" },
  balloon: {
    shape: "balloon",
    fill: "accent",
    tone: 60,
    opacity: 100,
    border: 2,
    radius: 14,
  },
  band: {
    shape: "band",
    fill: "dark",
    opacity: 82,
    border: 7,
    borderSide: "left",
  },
};
/** Everything one of the backgrounds above sets, so none keeps a piece of the one before it. */
const FILL_KEYS = [
  ...new Set(Object.values(FILLS).flatMap(Object.keys)),
] as LookKey[];

const keysOf = <T extends object>(from: T) => Object.keys(from) as (keyof T)[];

/** The three choices that already make an overlay look like the channel, and the door to the rest. */
export function OverlayLook({
  settings,
  setSettings,
  onOpen,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
  onOpen: (section?: "colors") => void;
}) {
  const t = useT();
  useEffect(loadFonts, []);
  const look = wornLook(settings, "chat");
  const set = (next: Look) => setSettings(change(settings, "chat", next));
  const own = !COLORS.includes(look.accent);
  const listed = Object.values(LETTERS).includes(look.font);
  return (
    <section className="rounded-md p-3 ring-1 ring-border">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="font-display text-base font-extrabold">
          {t("chat.look.title")}
        </h4>
        <Button size="sm" variant="primary" onClick={() => onOpen()}>
          <Palette className="size-4" aria-hidden /> {t("chat.look.open")}
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        <Row label={t("chat.look.color")}>
          {COLORS.map((color) => (
            <Swatch
              key={color}
              label={t(`chat.color.${colorName(color)}`)}
              background={color}
              on={color === look.accent}
              onClick={() => set({ accent: color })}
            />
          ))}
          <Swatch
            label={t("chat.look.color.own")}
            background={own ? look.accent : "var(--color-surface-3)"}
            on={own}
            onClick={() => onOpen("colors")}
          >
            <Plus
              className="size-4"
              style={{ color: own ? inkOn(look.accent) : undefined }}
              aria-hidden
            />
          </Swatch>
        </Row>
        <Row label={t("chat.look.letters")}>
          {keysOf(LETTERS).map((name) => (
            <Chip
              key={name}
              on={look.font === LETTERS[name]}
              style={{ fontFamily: fontStack(LETTERS[name]) }}
              onClick={() => set({ font: LETTERS[name] })}
            >
              {t(`chat.look.letters.${name}`)}
            </Chip>
          ))}
          {!listed && (
            <Chip
              on
              style={{ fontFamily: fontStack(look.font) }}
              onClick={() => onOpen()}
            >
              {fontById(look.font)?.name ?? localFamily(look.font)}
            </Chip>
          )}
        </Row>
        <Row label={t("chat.look.fill")}>
          {keysOf(FILLS).map((name) => (
            <Chip
              key={name}
              on={look.shape === FILLS[name].shape}
              onClick={() => {
                const bare = reset(settings, "chat", FILL_KEYS);
                setSettings(
                  change({ ...settings, ...bare }, "chat", FILLS[name]),
                );
              }}
            >
              {t(`chat.look.fill.${name}`)}
            </Chip>
          ))}
        </Row>
        <Switch
          label={t("chat.look.alerts")}
          on={follows(settings, "alerts")}
          onChange={(on) =>
            setSettings(setFollowing(settings, OTHER_SURFACES, on))
          }
        />
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <span className="w-16 shrink-0 text-[13px] font-bold">{label}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
