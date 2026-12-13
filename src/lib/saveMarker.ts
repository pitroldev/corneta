import { api } from "./api";
import type { I18n } from "./i18n";
import { announceMark } from "./markMoment";
import { toast } from "./toast";
let pending = false;
export async function saveMarker(i18n: Pick<I18n, "t" | "locale">) {
  if (pending) return;
  pending = true;
  const time = new Date();
  try {
    announceMark(await api.markMoment(), i18n, time);
  } catch {
    toast.error(i18n.t("live.markFail"));
  } finally {
    pending = false;
  }
}
