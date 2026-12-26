import { useI18n, useT, type MessageKey } from "../../../lib/i18n";
import type { AppSettings } from "../../../lib/types";
import { cn } from "../../../lib/utils";
import { change } from "../../../overlay/edit";
import type { Surface } from "../../../overlay/look";
import type { FullLook } from "../../../overlay/options";
import { placeOf } from "../../../overlay/settings";
import { Field } from "./controls";
import type { Patch } from "./history";
import { SettingAmount } from "./Options";
import { useStudio } from "./studio";

const TOP = ["top-left", "top", "top-right"] as const;
const BOTTOM = ["bottom-left", "bottom", "bottom-right"] as const;
type Spot = (typeof TOP)[number] | (typeof BOTTOM)[number] | "center";

/** Where each overlay may sit: a counter in the middle would cover the game. */
const SPOTS: Record<Surface, readonly Spot[]> = {
  chat: [...TOP, ...BOTTOM],
  alerts: [...TOP, "center", ...BOTTOM],
  highlight: ["top", ...BOTTOM],
  counter: [...TOP, ...BOTTOM],
};
const GRID: readonly (Spot | null)[] = [
  ...TOP,
  null,
  "center",
  null,
  ...BOTTOM,
];
const NAMES: Record<Spot, MessageKey> = {
  "top-left": "chat.overlay.pos.topLeft",
  top: "chat.overlay.pos.top",
  "top-right": "chat.overlay.pos.topRight",
  center: "chat.overlay.pos.center",
  "bottom-left": "chat.overlay.pos.bottomLeft",
  bottom: "chat.overlay.pos.bottom",
  "bottom-right": "chat.overlay.pos.bottomRight",
};

function moveTo(settings: AppSettings, surface: Surface, spot: Spot): Patch {
  switch (surface) {
    case "chat": {
      const [row, side = "center"] = spot.split("-");
      return {
        overlayChatPosition: row,
        ...change(settings, "chat", { align: side as FullLook["align"] }),
      };
    }
    case "alerts":
      return { overlayPosition: spot };
    case "highlight":
      return { overlayHighlightPosition: spot };
    case "counter":
      return { overlayCounterPosition: spot };
  }
}

function usePlace() {
  const t = useT();
  const { surface, settings } = useStudio();
  const now = placeOf(settings, surface).replace("-center", "");
  return { now, name: now in NAMES ? t(NAMES[now as Spot]) : undefined };
}

export function PlaceName() {
  return <span className="truncate">{usePlace().name}</span>;
}

export function PlacePicker() {
  const t = useT();
  const { surface, settings, save } = useStudio();
  const { now, name } = usePlace();
  return (
    <Field label={t("look.place.where")} value={name}>
      <div className="grid aspect-video w-56 grid-cols-3 grid-rows-3 gap-1.5 self-center rounded-md border-2 border-border bg-panel p-2">
        {GRID.map((spot, i) => {
          if (!spot || !SPOTS[surface].includes(spot)) return <span key={i} />;
          const on = spot === now;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              aria-label={t(NAMES[spot])}
              onClick={() => save(moveTo(settings, surface, spot))}
              className={cn(
                "rounded-sm transition-colors",
                on ? "bg-brass" : "bg-surface-3 hover:bg-brass/50",
              )}
            />
          );
        })}
      </div>
      <p className="text-center text-xs text-ink-muted">
        {t("look.place.drag")}
      </p>
    </Field>
  );
}

const seconds = (n: number) => `${n} s`;

/** Lines of the chat only leave the screen when the streamer asks for it. */
export function FadeAfter() {
  const { t } = useI18n();
  const { settings } = useStudio();
  return (
    <SettingAmount
      label={t("look.place.fade")}
      value={settings.overlayChatFadeSecs}
      min={0}
      max={120}
      step={5}
      text={(n) => (n ? seconds(n) : t("look.place.fade.never"))}
      patch={(n) => ({ overlayChatFadeSecs: n })}
    />
  );
}

/** How long it stays, which each overlay keeps in a setting of its own. */
export function Duration() {
  const { t } = useI18n();
  const { surface, settings } = useStudio();
  switch (surface) {
    case "chat":
      return (
        <>
          <SettingAmount
            label={t("look.place.max")}
            value={settings.overlayChatMax}
            min={1}
            max={40}
            text={String}
            patch={(n) => ({ overlayChatMax: n })}
          />
          <FadeAfter />
        </>
      );
    case "alerts":
      return (
        <SettingAmount
          label={t("look.place.seconds")}
          value={settings.overlayDurationSecs}
          min={2}
          max={30}
          text={seconds}
          patch={(n) => ({ overlayDurationSecs: n })}
        />
      );
    case "highlight":
      return (
        <SettingAmount
          label={t("look.place.seconds")}
          value={settings.overlayHighlightDurationSecs ?? 0}
          min={0}
          max={120}
          step={5}
          text={(n) => (n ? seconds(n) : t("look.place.manual"))}
          patch={(n) => ({ overlayHighlightDurationSecs: n })}
        />
      );
    case "counter":
      return null;
  }
}
