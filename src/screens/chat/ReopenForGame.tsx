import { useState } from "react";
import { Gamepad2 } from "lucide-react";
import { Modal } from "../../components/Modal";
import { Button } from "../../components/ui";
import { GAME_CHAT_TITLE } from "../../lib/gameChat";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";

/** The game mode of a desktop where the chat only stays over a game after Corneta opens again. */
export function ReopenForGame() {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const reopenForGameChat = useStore((s) => s.reopenForGameChat);
  const reopen = async () => {
    setBusy(true);
    try {
      await reopenForGameChat();
    } catch (error) {
      toast.error(errMsg(error));
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        variant="subtle"
        size="sm"
        onClick={() => setAsking(true)}
        title={t(GAME_CHAT_TITLE)}
      >
        <Gamepad2 className="size-4" /> {t("chat.game.enter")}
      </Button>
      {asking && (
        <Modal
          title={t("chat.game.reopen.title")}
          onClose={() => setAsking(false)}
          className="max-w-md rounded-lg border-2 border-border bg-surface pop"
        >
          <div className="p-6">
            <span className="mb-4 grid size-12 -rotate-3 place-items-center rounded-lg bg-brass text-brass-ink pop-brass">
              <Gamepad2 className="size-6" />
            </span>
            <h3 className="text-2xl leading-tight">
              {t("chat.game.reopen.title")}
            </h3>
            <p className="mt-2 text-sm text-ink-muted">
              {t("chat.game.reopen.body")}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setAsking(false)}>
                {t("chat.game.reopen.later")}
              </Button>
              <Button
                variant="primary"
                loading={busy}
                onClick={() => void reopen()}
              >
                {t("chat.game.reopen.now")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
