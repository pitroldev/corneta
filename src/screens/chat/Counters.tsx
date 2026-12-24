import { Plus, Trash2 } from "lucide-react";
import { CounterStepper } from "../../components/CounterStepper";
import { Button, Toggle } from "../../components/ui";
import { COUNTER_ICONS } from "../../lib/counterIcons";
import {
  COUNTER_PRESETS,
  MAX_COUNTERS,
  MAX_COUNTER_NAME,
  withCounter,
  withoutCounter,
} from "../../lib/counters";
import { useT } from "../../lib/i18n";
import type { AppSettings, Counter, CounterState } from "../../lib/types";
import { useCounters } from "../../lib/useCounters";
import { useConfirm } from "../../lib/useConfirm";
import { draftInputProps, useDraft } from "../../lib/useDraft";
import { cn } from "../../lib/utils";
import { PreviewFrame } from "./primitives";

function CounterRow({
  counter,
  onChange,
  onRemove,
}: {
  counter: CounterState;
  onChange: (patch: Partial<Counter>) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const { name, shown } = counter;
  const removeStep = useConfirm();
  const nameDraft = useDraft(
    name,
    (next) => onChange({ name: next }),
    (next) => next.trim() || name,
  );
  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-l-4 border-border-soft bg-surface px-3 py-2",
        shown ? "border-l-ok" : "border-l-border",
      )}
    >
      <div
        role="group"
        aria-label={t("counter.icon", { name })}
        className="flex gap-0.5"
      >
        {COUNTER_PRESETS.map(({ icon }) => {
          const Icon = COUNTER_ICONS[icon];
          const on = counter.icon === icon;
          return (
            <button
              key={icon}
              type="button"
              aria-pressed={on}
              aria-label={t(`counter.icon.${icon}`)}
              data-on-brass={on ? "" : undefined}
              onClick={() => onChange({ icon })}
              className={cn(
                "grid size-9 place-items-center rounded-md transition-colors",
                on
                  ? "bg-brass text-brass-ink"
                  : "text-ink-faint hover:bg-surface-2 hover:text-ink",
              )}
            >
              <Icon className="size-5" aria-hidden />
            </button>
          );
        })}
      </div>
      <input
        {...draftInputProps(nameDraft)}
        maxLength={MAX_COUNTER_NAME}
        aria-label={t("counter.name")}
        className="h-9 min-w-32 flex-1 rounded-md border-2 border-border bg-surface px-2 font-display text-sm font-bold text-ink outline-none focus:border-brass"
      />
      <CounterStepper counter={counter} />
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-ink-muted">
          {t(shown ? "chat.overlay.chats.shown" : "chat.overlay.chats.hidden")}
        </span>
        <Toggle
          checked={shown}
          onChange={(next) => onChange({ shown: next })}
          label={t("counter.show", { name })}
        />
        <Button
          size="sm"
          variant={removeStep.armed ? "danger" : "ghost"}
          aria-label={
            removeStep.armed ? undefined : t("counter.remove", { name })
          }
          onClick={() => {
            if (removeStep.confirm()) onRemove();
          }}
        >
          <Trash2 className="size-4" aria-hidden />
          {removeStep.armed && t("chat.common.removeConfirm")}
        </Button>
      </div>
    </li>
  );
}

export function Counters({
  settings,
  setSettings,
}: {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
}) {
  const t = useT();
  const states = useCounters();
  const { counters } = settings;
  return (
    <section className="rounded-md bg-surface-2/60 p-2.5 ring-1 ring-border">
      <h4 className="text-[11px] font-bold uppercase tracking-wide text-brass">
        {t(counters.length ? "counter.title" : "counter.title.empty")}
      </h4>
      <p className="mb-2 mt-1 text-xs text-ink-muted">{t("counter.hint")}</p>
      <ul className="flex flex-col gap-2">
        {counters.map((counter) => (
          <CounterRow
            key={counter.id}
            counter={{
              ...counter,
              value: states.find(({ id }) => id === counter.id)?.value ?? 0,
            }}
            onChange={(patch) =>
              setSettings({
                counters: counters.map((other) =>
                  other.id === counter.id ? { ...other, ...patch } : other,
                ),
              })
            }
            onRemove={() => setSettings(withoutCounter(settings, counter.id))}
          />
        ))}
      </ul>
      {counters.length < MAX_COUNTERS && (
        <div
          className={cn("flex flex-wrap gap-1.5", counters.length && "mt-2")}
        >
          {COUNTER_PRESETS.map(({ icon, name }) => {
            const Icon = COUNTER_ICONS[icon];
            return (
              <Button
                key={icon}
                size="sm"
                variant="outline"
                onClick={() =>
                  setSettings(withCounter(settings, icon, t(name)))
                }
              >
                <Plus className="size-3.5" aria-hidden />
                <Icon className="size-4 text-brass" aria-hidden />
                {t(name)}
              </Button>
            );
          })}
        </div>
      )}
    </section>
  );
}

const PREVIEW_SIZE: Record<string, number> = { sm: 9, md: 12, lg: 16 };

export function CounterPreview({ settings }: { settings: AppSettings }) {
  const t = useT();
  const shown = useCounters().filter((counter) => counter.shown);
  const sample = shown.length
    ? shown
    : [
        {
          id: "sample",
          icon: COUNTER_PRESETS[0]!.icon,
          name: t(COUNTER_PRESETS[0]!.name),
          value: 27,
        },
      ];
  return (
    <PreviewFrame position={settings.overlayCounterPosition}>
      <div
        className={cn(
          "flex max-w-[80%] flex-col gap-1",
          settings.overlayCounterPosition.endsWith("left")
            ? "items-start"
            : settings.overlayCounterPosition.endsWith("right")
              ? "items-end"
              : "items-center",
        )}
        style={{ fontSize: PREVIEW_SIZE[settings.overlayCounterScale] }}
      >
        {sample.map((counter) => {
          const Icon = COUNTER_ICONS[counter.icon];
          return (
            <span
              key={counter.id}
              className="flex max-w-full items-center gap-[0.5em] rounded-[0.35em] border border-[#ffb323] bg-[#14100ae6] px-[0.75em] py-[0.25em] font-display font-extrabold leading-none text-white"
            >
              <Icon
                className="size-[1.4em] shrink-0 text-[#ffb323]"
                aria-hidden
              />
              <span className="truncate uppercase">{counter.name}</span>
              <span className="text-[1.8em] tabular-nums text-[#ffb323]">
                {counter.value}
              </span>
            </span>
          );
        })}
      </div>
    </PreviewFrame>
  );
}
