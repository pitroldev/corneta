"use client";

import { Pause, Play } from "lucide-react";
import { useCalm } from "./hooks";
import { motion } from "./motion";

/** Stops everything on the page that moves by itself. */
export function MotionButton({
  copy,
  worded = false,
}: {
  copy: { pause: string; resume: string };
  /** With the words beside the icon, for the menu. */
  worded?: boolean;
}) {
  const calm = useCalm();
  const label = calm ? copy.resume : copy.pause;
  return (
    <button
      type="button"
      className="b-motion"
      aria-label={worded ? undefined : label}
      title={worded ? undefined : label}
      onClick={() => motion().setCalm(!calm)}
    >
      {calm ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      {worded && label}
    </button>
  );
}
