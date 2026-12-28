import { useT } from "../lib/i18n";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { installUpdate, updateBusy, useUpdate } from "../lib/updater";
import { errMsg } from "../lib/utils";

/**
 * Installing the version that was found. It restarts the app and ends the media processes, so it
 * waits for the engine to be fully stopped.
 */
export function useInstallUpdate() {
  const t = useT();
  const info = useUpdate((s) => s.info);
  const installing = useUpdate(updateBusy);
  // Starting and error states can still own active media processes.
  const live = useStore((s) => s.snapshot.state !== "stopped");
  const install = async () => {
    if (!info || installing || live) return;
    try {
      const outcome = await installUpdate(info);
      toast.info(
        t(
          outcome === "cancelled"
            ? "components.update.cancelled"
            : outcome === "current"
              ? "components.update.store.current"
              : "components.update.installed.toast",
        ),
      );
    } catch (error) {
      toast.error(
        t("components.update.install.error", { error: errMsg(error) }),
      );
    }
  };
  return { info, installing, live, install: () => void install() };
}
