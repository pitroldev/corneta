import { useRef, useState } from "react";
import { Button } from "../../components/ui";
import { Modal } from "../../components/Modal";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";

export function DisconnectDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const disconnect = useStore((s) => s.disconnectChat);
  async function stop() {
    if (busy) return;
    setBusy(true);
    try {
      await disconnect();
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      onClose();
    }
  }
  return (
    <Modal
      title={t("chat.stopAll")}
      onClose={onClose}
      initialFocusRef={cancel}
      className="max-w-sm [&>div]:space-y-3 rounded-lg border border-border bg-surface p-4"
    >
      <h3 className="text-lg">{t("chat.stopAll")}</h3>
      <p className="text-sm text-ink-muted">{t("chat.stopExplain")}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          ref={cancel}
          className="rounded px-2 text-sm font-semibold"
          onClick={onClose}
        >
          {t("chat.stay")}
        </button>
        <Button variant="danger" loading={busy} onClick={() => void stop()}>
          {t("chat.action.disconnect")}
        </Button>
      </div>
    </Modal>
  );
}
