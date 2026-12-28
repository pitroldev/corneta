import { useCallback } from "react";
import { drawBrbSlate, NIGHT, SLATE } from "../../lib/brbSlate";
import type { DrawnLook } from "../../lib/channelLook";
import { useT } from "../../lib/i18n";
import { useDrawing } from "./useDrawing";

/** The pause screen as viewers get it. A wide box cuts it, but never what is written on it. */
export function PausePicture({
  look,
}: {
  /** Null for the one Corneta always had. */
  look: DrawnLook | null;
}) {
  const t = useT();
  const draw = useCallback(
    (context: CanvasRenderingContext2D) =>
      drawBrbSlate(context, t, SLATE.wide, look),
    [look, t],
  );
  const [, canvas] = useDrawing(draw, look?.letters ?? "full");
  return (
    <div
      className="absolute inset-0 grid place-content-center overflow-hidden [container-type:size]"
      style={{ backgroundColor: NIGHT }}
    >
      <canvas
        ref={canvas}
        width={SLATE.wide.width}
        height={SLATE.wide.height}
        role="img"
        aria-label={t("settings.brb.slate.preview.alt")}
        className="w-[min(100cqw,290cqh)]"
      />
    </div>
  );
}
