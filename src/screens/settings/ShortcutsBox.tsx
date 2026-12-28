import { X } from "lucide-react";
import { Modal } from "../../components/Modal";
import { IconButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { choosingShortcut } from "./ShortcutCapture";
import { KeyHints, ShortcutList } from "./ShortcutList";

/** Every shortcut in one place, a key or a click away from any screen. */
export function ShortcutsBox({
  gameChat,
  onClose,
}: {
  gameChat: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const title = t("components.shortcuts.title");
  return (
    <Modal
      title={title}
      onClose={onClose}
      onEscape={choosingShortcut}
      className="max-w-[560px] rounded-xl bg-surface pop"
    >
      <div className="p-6 [@media(max-height:719px)]:p-5">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl">{title}</h2>
            <p className="mt-1 text-sm font-semibold text-ink-muted">
              {t("components.shortcuts.everywhere")}
            </p>
          </div>
          <IconButton
            label={t("components.dialog.close")}
            onClick={onClose}
            className="-mr-1.5 -mt-1"
          >
            <X className="size-5" aria-hidden />
          </IconButton>
        </div>
        <div className="my-3 [@media(max-height:719px)]:my-2">
          <ShortcutList gameChat={gameChat} idPrefix="box-" />
        </div>
        <KeyHints />
      </div>
    </Modal>
  );
}
