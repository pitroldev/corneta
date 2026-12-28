import { useEffect, useRef } from "react";
import { leavesSummary, reportOf, type EndedLive } from "./endedLive";
import { finishedLives } from "./finishedLives";
import { useT, type I18n } from "./i18n";
import { useStore } from "./store";
import { toast } from "./toast";

/** Opens the report of this live, or the list while that one is not ready. */
export async function openReportOf(
  ended: EndedLive,
  t: I18n["t"],
): Promise<void> {
  const lives = await finishedLives(t).catch(() => []);
  const { openReport, requestNavigate } = useStore.getState();
  const report = reportOf(lives, ended);
  if (report) openReport(report.id);
  else requestNavigate("reports");
}

/** All that is said of a live without a summary. */
export const offerReport = (ended: EndedLive, t: I18n["t"]) =>
  toast.action(
    t("golive.toast.stopped"),
    t("golive.toast.stopped.action"),
    () => void openReportOf(ended, t),
  );

/** Says that a live ended to whoever is not looking at its summary, however it was ended. */
export function announceEnds(
  look: () => { t: I18n["t"]; onLiveScreen: boolean },
): () => void {
  return useStore.subscribe(({ ended }, before) => {
    // One that fell has its own notice on every screen.
    if (!ended || ended === before.ended || ended.dropped) return;
    const { t, onLiveScreen } = look();
    if (!leavesSummary(ended)) offerReport(ended, t);
    else if (!onLiveScreen)
      toast.action(
        t("golive.toast.stopped"),
        t("golive.toast.stopped.summary"),
        () => useStore.getState().requestNavigate("golive"),
      );
  });
}

export function useAnnounceEnd(onLiveScreen: boolean) {
  const t = useT();
  const look = useRef({ t, onLiveScreen });
  useEffect(() => {
    look.current = { t, onLiveScreen };
  });
  useEffect(() => announceEnds(() => look.current), []);
}
