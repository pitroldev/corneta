import type { I18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";

/**
 * Ends the live of now and says what became of it. The picture may arrive while a start is being
 * cancelled, and then there was a live, with a report.
 */
export async function endLive(t: I18n["t"]) {
  const { stop, requestNavigate } = useStore.getState();
  try {
    if ((await stop()) !== "ended")
      return toast.info(t("golive.toast.canceled"));
    toast.action(
      t("golive.toast.stopped"),
      t("golive.toast.stopped.action"),
      () => requestNavigate("reports"),
    );
  } catch (error) {
    toast.error(errMsg(error));
  }
}
