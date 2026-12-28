import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, Toggle } from "../../components/ui";
import { useT } from "../../lib/i18n";
import type { Corner } from "../../lib/overlayScene";
import { useStore } from "../../lib/store";
import { cn } from "../../lib/utils";

/**
 * During a live, tells whether viewers have what is on the screen and, when they do not, asks what to
 * do about it. What waits can outlast the live.
 */
export function AirLine({
  live,
  waiting,
  closing = false,
  onLeave,
  onPut,
}: {
  live: boolean;
  waiting: boolean;
  /** The streamer is on the way out, and has to choose first. */
  closing?: boolean;
  onLeave: () => void;
  onPut: () => void;
}) {
  const t = useT();
  const straight = useStore((s) => s.config!.settings.lookStraightOnAir);
  const setSettings = useStore((s) => s.setSettings);
  const line = useRef<HTMLParagraphElement>(null);
  const answered = useRef(false);
  useEffect(() => {
    // The question takes the keyboard, and so does what comes after buttons that are gone.
    if (closing || (answered.current && !waiting)) line.current!.focus();
    answered.current = false;
  }, [closing, waiting]);
  const answer = (act: () => void) => () => {
    answered.current = true;
    act();
  };
  const off = live ? "" : ".off";
  return (
    <>
      <p
        ref={line}
        role="status"
        tabIndex={-1}
        className="min-w-0 flex-1 text-sm leading-snug outline-none!"
      >
        {!waiting ? (
          <span className="flex items-center gap-2 font-bold text-ok">
            <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />
            {t("overlays.air.same")}
          </span>
        ) : closing ? (
          <b className="font-display text-base">
            {t(`overlays.air.closing${off}`)}
          </b>
        ) : (
          <>
            <b className="font-display text-base">{t("overlays.air.only")}</b>{" "}
            <span className="text-ink-muted">
              {t(`overlays.air.before${off}`)}
            </span>
          </>
        )}
      </p>
      {waiting ? (
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" onClick={answer(onLeave)}>
            {t("overlays.air.leave")}
          </Button>
          <Button variant="primary" onClick={answer(onPut)}>
            {t(`overlays.air.put${off}`)}
          </Button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm font-semibold">
            {t("overlays.air.straight")}
          </span>
          <Toggle
            checked={straight}
            onChange={(on) => setSettings({ lookStraightOnAir: on })}
            label={t("overlays.air.straight")}
          />
        </div>
      )}
    </>
  );
}

const AT: Record<Corner, string> = {
  "top-left": "left-3 top-3",
  "top-right": "right-3 top-3",
  "bottom-left": "bottom-3 left-3",
  "bottom-right": "bottom-3 right-3",
};

/** Over a picture of the stream: whether viewers have it. */
export function AirBadge({
  waiting,
  corner,
}: {
  waiting: boolean;
  corner: Corner;
}) {
  const t = useT();
  return (
    <span
      className={cn(
        "pointer-events-none absolute z-40 rounded-md px-2.5 py-1 font-display text-sm font-extrabold",
        AT[corner],
        waiting ? "bg-white text-night" : "bg-live text-night",
      )}
    >
      {t(waiting ? "overlays.air.yours" : "overlays.air.on")}
    </span>
  );
}
