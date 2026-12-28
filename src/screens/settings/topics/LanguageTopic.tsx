import { Moon, Sun } from "lucide-react";
import { Choice, type ChoiceOption } from "../../../components/Choice";
import { Keys } from "../../../components/Keys";
import { LOCALE_LABEL, LOCALES, rich, useT } from "../../../lib/i18n";
import { useStore } from "../../../lib/store";
import {
  BIGGER_TEXT_KEYS,
  TEXT_SIZES,
  useTextHeldBack,
} from "../../../lib/textSize";
import type { AppSettings } from "../../../lib/types";
import { SettingRow } from "../SettingPrimitives";

const LETTERS = {
  normal: "text-[22px]",
  larger: "text-[29px]",
  largest: "text-4xl",
};

export function LanguageTopic() {
  const t = useT();
  const language = useStore((s) => s.config!.settings.language);
  const theme = useStore((s) => s.config!.settings.theme);
  const textSize = useStore((s) => s.config!.settings.textSize);
  const setSettings = useStore((s) => s.setSettings);
  const heldBack = useTextHeldBack((s) => s.heldBack);
  // Language names use their own language so users can recover from an accidental locale choice.
  const languages: ChoiceOption<AppSettings["language"]>[] = [
    { value: "auto", label: t("settings.language.auto") },
    ...LOCALES.map((one) => ({ value: one, label: LOCALE_LABEL[one] })),
  ];
  return (
    <>
      <SettingRow
        id="textSize"
        title={t("settings.textSize.title")}
        desc={rich(t, "settings.textSize.keys", {
          keys: <Keys keys={BIGGER_TEXT_KEYS} className="mx-0.5" />,
        })}
        below={
          <>
            <Choice
              size="tall"
              label={t("settings.textSize.title")}
              value={textSize}
              options={TEXT_SIZES.map((size) => ({
                value: size,
                label: (
                  <>
                    <span
                      aria-hidden
                      className={`font-extrabold leading-none ${LETTERS[size]}`}
                    >
                      Aa
                    </span>
                    <span className="font-sans text-[13px] font-semibold leading-none">
                      {t(`settings.textSize.${size}`)}
                    </span>
                  </>
                ),
              }))}
              onChange={(next) => setSettings({ textSize: next })}
              className="mt-2.5 grid grid-cols-3 gap-2"
            />
            <p
              role="status"
              className="text-[13px] font-semibold text-warn not-empty:mt-2"
            >
              {heldBack && t("settings.textSize.noRoom")}
            </p>
          </>
        }
      />
      <SettingRow
        id="language"
        title={t("settings.language.title")}
        desc={t("settings.language.desc")}
        below={
          <Choice
            size="sm"
            label={t("settings.language.title")}
            value={language}
            options={languages}
            onChange={(next) => setSettings({ language: next })}
            className="mt-2.5"
          />
        }
      />
      <SettingRow id="theme" title={t("settings.theme.title")}>
        <Choice
          size="sm"
          label={t("settings.theme.title")}
          value={theme}
          options={[
            {
              value: "dark",
              label: (
                <>
                  <Moon className="size-4" aria-hidden />
                  {t("settings.theme.dark")}
                </>
              ),
            },
            {
              value: "light",
              label: (
                <>
                  <Sun className="size-4" aria-hidden />
                  {t("settings.theme.light")}
                </>
              ),
            },
          ]}
          onChange={(next) => setSettings({ theme: next })}
        />
      </SettingRow>
    </>
  );
}
