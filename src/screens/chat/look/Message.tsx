/** What the chat keeps outside the look about its messages. */
import { X } from "lucide-react";
import { useState } from "react";
import { Button, Input } from "../../../components/ui";
import { useT } from "../../../lib/i18n";
import { Field, Switch } from "./controls";
import { SettingAmount } from "./Options";
import { useStudio } from "./studio";

/** Matches the native limit. */
const MAX_NAMES = 200;

function HiddenNames() {
  const t = useT();
  const { settings, save } = useStudio();
  const [typed, setTyped] = useState("");
  const names = settings.overlayChatHiddenNames;
  const name = typed.trim().replace(/^@/, "").toLowerCase();
  return (
    <Field label={t("look.message.names")}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name && !names.includes(name))
            save({ overlayChatHiddenNames: [...names, name] });
          setTyped("");
        }}
      >
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          maxLength={64}
          spellCheck={false}
          placeholder={t("look.message.names.add")}
          aria-label={t("look.message.names.add")}
          className="h-9 min-w-0 flex-1"
        />
        <Button
          type="submit"
          className="h-9"
          disabled={!name || names.length >= MAX_NAMES}
        >
          {t("look.message.names.add.do")}
        </Button>
      </form>
      {names.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {names.map((hidden) => (
            <li key={hidden} className="max-w-full">
              <button
                type="button"
                aria-label={t("look.message.names.remove", { name: hidden })}
                onClick={() =>
                  save({
                    overlayChatHiddenNames: names.filter(
                      (other) => other !== hidden,
                    ),
                  })
                }
                className="flex h-8 max-w-full items-center gap-1.5 rounded-md bg-surface-2 px-2.5 text-[13px] font-bold hover:bg-surface-3"
              >
                <span className="truncate">{hidden}</span>
                <X className="size-3.5 shrink-0 text-ink-faint" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}

export function LetterSize() {
  const t = useT();
  const { settings } = useStudio();
  return (
    <SettingAmount
      label={t("look.opt.size")}
      value={settings.overlayChatSize}
      min={10}
      max={48}
      text={(n) => `${n} px`}
      patch={(n) => ({ overlayChatSize: n })}
    />
  );
}

export function PlatformSwitch() {
  const t = useT();
  const { settings, save } = useStudio();
  return (
    <Switch
      label={t("look.message.platform")}
      on={settings.overlayChatPlatform}
      onChange={(on) => save({ overlayChatPlatform: on })}
    />
  );
}

export function BadgeSwitch() {
  const t = useT();
  const { settings, save } = useStudio();
  return (
    <Switch
      label={t("look.message.badges")}
      on={settings.overlayChatBadges}
      onChange={(on) => save({ overlayChatBadges: on })}
    />
  );
}

export function HiddenPeople() {
  const t = useT();
  const { settings, save } = useStudio();
  return (
    <>
      <Switch
        label={t("look.message.commands")}
        on={settings.overlayChatHideCommands}
        onChange={(on) => save({ overlayChatHideCommands: on })}
      />
      <Switch
        label={t("look.message.bots")}
        on={settings.overlayChatHideBots}
        onChange={(on) => save({ overlayChatHideBots: on })}
      />
      <HiddenNames />
    </>
  );
}
