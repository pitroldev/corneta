import { useState } from "react";
import { api } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { saveMarker } from "../lib/saveMarker";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { errMsg } from "../lib/utils";

/** The two things a streamer does mid-live from any screen. */
export function useLiveQuick() {
  const { t, locale } = useI18n();
  const paused = useStore((s) => s.snapshot.forcedBrb ?? false);
  const canPause = useStore((s) => s.config?.settings.brbEnabled ?? false);
  const [pausing, setPausing] = useState(false);
  const [marking, setMarking] = useState(false);
  const locked = pausing || (!canPause && !paused);

  const togglePause = async ({ detail: clicks }: { detail: number }) => {
    // The second half of a double click would undo the first.
    if (locked || clicks > 1) return;
    setPausing(true);
    try {
      await api.setForceBrb(!paused);
      toast.success(
        t(paused ? "golive.brb.toast.back" : "golive.brb.toast.on"),
      );
    } catch (error) {
      toast.error(errMsg(error));
    } finally {
      setPausing(false);
    }
  };

  const mark = async () => {
    if (marking) return;
    setMarking(true);
    try {
      await saveMarker({ t, locale });
    } finally {
      setMarking(false);
    }
  };

  return {
    paused,
    locked,
    pauseTitle: t(
      !canPause && !paused
        ? "golive.brb.armHint.title"
        : paused
          ? "golive.brb.title.back"
          : "golive.brb.title.on",
    ),
    togglePause,
    marking,
    mark,
  };
}
