"use client";

import { Pause, Play } from "lucide-react";
import { useCalm } from "./hooks";
import { motion } from "./motion";

/** Stops everything on the page that moves by itself. */
export function MotionButton({
  copy,
}: {
  copy: { pause: string; resume: string };
}) {
  const calm = useCalm();
  const label = calm ? copy.resume : copy.pause;
  return (
    <button
      type="button"
      className="b-motion"
      aria-label={label}
      title={label}
      onClick={() => motion().setCalm(!calm)}
    >
      {calm ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </button>
  );
}
