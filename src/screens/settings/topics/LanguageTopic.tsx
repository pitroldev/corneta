import { Choice, type ChoiceOption } from "../../../components/Choice";
import { LOCALE_LABEL, LOCALES, useT } from "../../../lib/i18n";
import { useStore } from "../../../lib/store";
import type { AppSettings } from "../../../lib/types";
import { SettingRow, SettingToggle } from "../SettingPrimitives";

export function LanguageTopic() {
  const t = useT();
  const language = useStore((s) => s.config!.settings.language);
  const theme = useStore((s) => s.config!.settings.theme);
  const setSettings = useStore((s) => s.setSettings);
  // Language names use their own language so users can recover from an accidental locale choice.
  const languages: ChoiceOption<AppSettings["language"]>[] = [
    { value: "auto", label: t("settings.language.auto") },
    ...LOCALES.map((one) => ({ value: one, label: LOCALE_LABEL[one] })),
  ];
  return (
    <>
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
      <SettingToggle
        id="theme"
        title={t("settings.appearance.lightTheme.title")}
        checked={theme === "light"}
        onChange={(on) => setSettings({ theme: on ? "light" : "dark" })}
      />
    </>
  );
}
