import { ChevronDown, Keyboard, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { CounterStepper } from "../../components/CounterStepper";
import { MenuItem, Popup } from "../../components/Popup";
import { Button, IconButton, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { COUNTER_ICONS } from "../../lib/counterIcons";
import {
  COUNTER_PRESETS,
  MAX_COUNTER_NAME,
  MAX_COUNTERS,
  withCounter,
  withoutCounter,
} from "../../lib/counters";
import { useT } from "../../lib/i18n";
import { shortcutLabel } from "../../lib/shortcuts";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { AppSettings, Counter, CounterState } from "../../lib/types";
import { useConfirm } from "../../lib/useConfirm";
import { useCounters } from "../../lib/useCounters";
import { draftInputProps, useDraft } from "../../lib/useDraft";
import { cn, errMsg } from "../../lib/utils";
import { Row } from "./rows";

interface Props {
  settings: AppSettings;
  setSettings: (patch: Partial<AppSettings>) => void;
}

/** One button for each thing people usually count. */
export function NewCounter({ settings, setSettings }: Props) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-1.5">
      {COUNTER_PRESETS.map(({ icon, name }) => {
        const Icon = COUNTER_ICONS[icon];
        return (
          <Button
            key={icon}
            size="sm"
            onClick={() => setSettings(withCounter(settings, icon, t(name)))}
          >
            <Plus className="size-3.5 text-ink-faint" aria-hidden />
            <Icon className="size-4" aria-hidden />
            {t(name)}
          </Button>
        );
      })}
    </div>
  );
}

/** Every counter of the streamer, with what each one is called and who sees it. */
export function CounterList({ settings, setSettings }: Props) {
  const t = useT();
  const states = useCounters();
  const { counters } = settings;
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y divide-border-soft">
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
        <NewCounter settings={settings} setSettings={setSettings} />
      )}
      <p className="text-pretty text-xs text-ink-muted">{t("counter.hint")}</p>
    </div>
  );
}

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
  const { id, name, icon, shown, value } = counter;
  const removal = useConfirm();
  const nameDraft = useDraft(
    name,
    (next) => onChange({ name: next }),
    (next) => next.trim() || name,
  );
  const put = (number: number) =>
    api
      .setCounter(id, number)
      .catch((error: unknown) => void toast.error(errMsg(error)));
  const zero = () =>
    void put(0).then(() =>
      toast.action(
        t("counter.zeroed", { name }),
        t("core.undo"),
        () => void put(value),
      ),
    );
  const Icon = COUNTER_ICONS[icon];
  return (
    <li className="flex min-h-12 items-center gap-2 py-1">
      <Popup
        menu
        align="start"
        label={t("counter.icon", { name })}
        trigger={(props) => (
          <IconButton label={t("counter.icon", { name })} {...props}>
            <Icon className="size-5" aria-hidden />
          </IconButton>
        )}
      >
        {COUNTER_PRESETS.map((one) => (
          <MenuItem
            key={one.icon}
            icon={COUNTER_ICONS[one.icon]}
            onClick={() => onChange({ icon: one.icon })}
          >
            {t(`counter.icon.${one.icon}`)}
          </MenuItem>
        ))}
      </Popup>
      <input
        {...draftInputProps(nameDraft)}
        maxLength={MAX_COUNTER_NAME}
        aria-label={t("counter.name")}
        className="h-9 min-w-24 flex-1 rounded-md border-2 border-transparent bg-transparent px-2 font-display text-sm font-bold text-ink outline-none hover:border-border focus:border-brass"
      />
      <CounterStepper counter={counter} quiet />
      <IconButton
        label={t("counter.zero", { name })}
        disabled={value === 0}
        onClick={zero}
      >
        <RotateCcw className="size-4" aria-hidden />
      </IconButton>
      <span className="flex w-56 shrink-0 items-center justify-end gap-2">
        {/* The question takes the place of these, so nothing else on the line moves. */}
        {!removal.armed && (
          <>
            <span
              className={cn(
                "min-w-0 text-right text-xs font-bold leading-tight",
                shown ? "text-ink" : "text-ink-muted",
              )}
            >
              {t(
                shown
                  ? "chat.overlay.chats.shown"
                  : "chat.overlay.chats.hidden",
              )}
            </span>
            <Toggle
              checked={shown}
              onChange={(next) => onChange({ shown: next })}
              label={t("counter.show", { name })}
            />
          </>
        )}
        <Button
          size="sm"
          variant={removal.armed ? "danger" : "ghost"}
          title={t("counter.remove", { name })}
          className={cn("h-9 rounded-md", !removal.armed && "w-9 px-0")}
          onClick={() => {
            if (removal.confirm()) onRemove();
          }}
        >
          {removal.armed ? (
            t("chat.common.removeConfirm")
          ) : (
            <Trash2 className="size-4" aria-hidden />
          )}
        </Button>
      </span>
    </li>
  );
}

/** Keys that change the number from inside a game, which Settings keeps with the others. */
export function CounterKeys({ settings }: Pick<Props, "settings">) {
  const t = useT();
  const requestNavigate = useStore((s) => s.requestNavigate);
  const openSettingsTopic = useStore((s) => s.openSettingsTopic);
  const { counterUpShortcut: up, counterDownShortcut: down } = settings;
  return (
    <Row label={t("counter.keys")}>
      <Button
        size="sm"
        className="h-auto min-h-8 py-1"
        onClick={() => {
          openSettingsTopic("shortcuts");
          requestNavigate("settings");
        }}
      >
        <Keyboard className="size-4 shrink-0 text-ink-faint" aria-hidden />
        {up || down ? (
          <span className="grid text-left text-xs font-semibold leading-4">
            {up && <span>+ {shortcutLabel(up)}</span>}
            {down && <span>− {shortcutLabel(down)}</span>}
          </span>
        ) : (
          t("counter.keys.choose")
        )}
      </Button>
    </Row>
  );
}

/** The number most people come here for, without opening anything. */
export function QuickCounter({ counters }: { counters: CounterState[] }) {
  const t = useT();
  const [picked, pick] = useState<string | null>(null);
  const counter = counters.find(({ id }) => id === picked) ?? counters[0];
  if (!counter) return null;
  const Icon = COUNTER_ICONS[counter.icon];
  return (
    <span className="flex items-center gap-1">
      {counters.length > 1 && (
        <Popup
          menu
          align="start"
          label={t("counter.title")}
          trigger={(props) => (
            <Button
              size="sm"
              className="px-2"
              title={counter.name}
              aria-label={`${t("counter.title")}: ${counter.name}`}
              {...props}
            >
              <Icon className="size-4" aria-hidden />
              <ChevronDown className="size-3.5 text-ink-faint" aria-hidden />
            </Button>
          )}
        >
          {counters.map(({ id, icon, name }) => (
            <MenuItem
              key={id}
              icon={COUNTER_ICONS[icon]}
              onClick={() => pick(id)}
            >
              {name}
            </MenuItem>
          ))}
        </Popup>
      )}
      <CounterStepper counter={counter} quiet />
    </span>
  );
}
