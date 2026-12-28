import { useT } from "../../../lib/i18n";
import { SettingNote } from "../SettingPrimitives";
import { KeyHints, ShortcutList } from "../ShortcutList";

export function ShortcutsTopic({ gameChat }: { gameChat: boolean }) {
  const t = useT();
  return (
    <>
      <ShortcutList gameChat={gameChat} />
      <SettingNote className="pb-4">{t("settings.hotkey.desc")}</SettingNote>
      <KeyHints />
    </>
  );
}
