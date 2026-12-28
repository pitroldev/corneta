import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { useI18n } from "../lib/i18n";
import { pausePhase } from "../lib/livePause";
import { saveMarker } from "../lib/saveMarker";
import { useStore } from "../lib/store";
import { switchPause, usePause } from "./pauseSession";

/** The two things a streamer does mid-live from any screen. */
export function useLiveQuick() {
  const { t, locale } = useI18n();
  const phase = usePause(pausePhase);
  const asking = usePause((s) => s.asked !== null);
  const canPause = useStore((s) => s.config?.settings.brbEnabled ?? false);
  const [marking, setMarking] = useState(false);
  const paused = phase !== "off";
  const returning = phase === "returning" || (paused && asking);
  const locked = asking || returning || (!canPause && !paused);

  // The button of a pause leaves when it begins, and another one takes its place under the mouse.
  const single = ({ detail: clicks }: MouseEvent) => clicks <= 1;

  const mark = async (event: MouseEvent) => {
    if (marking || !single(event)) return;
    setMarking(true);
    try {
      await saveMarker({ t, locale });
    } finally {
      setMarking(false);
    }
  };

  return {
    paused,
    returning,
    locked,
    pauseTitle: t(
      canPause ? "golive.brb.title.on" : "golive.brb.armHint.title",
    ),
    /** For the button that pauses and for the one that comes back. */
    pauseButton: {
      "aria-disabled": locked,
      onClick: (event: MouseEvent) => {
        if (!locked && single(event)) void switchPause(t);
      },
      // A key held down would pause and come back over and over.
      onKeyDown: (event: KeyboardEvent) => {
        if (event.repeat) event.preventDefault();
      },
    },
    marking,
    mark,
  };
}
