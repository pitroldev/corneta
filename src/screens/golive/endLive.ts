import type { I18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { errMsg } from "../../lib/utils";

/**
 * Ends the live of now. The picture may arrive while a start is being cancelled, and then there was
 * a live, whose end is told like any other.
 */
export async function endLive(t: I18n["t"]) {
  try {
    if ((await useStore.getState().stop()) !== "ended")
      toast.info(t("golive.toast.canceled"));
  } catch (error) {
    toast.error(errMsg(error));
  }
}
