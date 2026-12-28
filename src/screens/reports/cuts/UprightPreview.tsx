import { useCallback, useEffect, useRef } from "react";
import { frameParts } from "../../../lib/export/framing";
import { useT } from "../../../lib/i18n";
import { onEachPicture } from "../../../lib/stillVideo";
import type { Reframe } from "../../../lib/types";
import { cn } from "../../../lib/utils";
import type { CutVideo } from "./useCutVideo";

/** The upright cut as it will be saved, drawn from the video beside it. */
export function UprightPreview({
  video: { ref, playing, size },
  framing,
  className,
}: {
  video: CutVideo;
  framing: Reframe;
  className?: string;
}) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const aspect = size.width / size.height;
  const draw = useCallback(() => {
    const video = ref.current;
    const paper = canvas.current;
    const pen = paper?.getContext("2d");
    if (!video || !paper || !pen || !video.videoWidth) return;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const { videoWidth, videoHeight } = video;
    pen.imageSmoothingQuality = "high";
    for (const part of frameParts(framing, aspect))
      pen.drawImage(
        video,
        part.left * videoWidth,
        part.top * videoHeight,
        part.w * videoWidth,
        part.h * videoHeight,
        0,
        part.outTop * paper.height,
        paper.width,
        part.outHeight * paper.height,
      );
  }, [aspect, framing, ref]);

  useEffect(() => {
    const video = ref.current;
    draw();
    video?.addEventListener("seeked", draw);
    video?.addEventListener("loadeddata", draw);
    return () => {
      video?.removeEventListener("seeked", draw);
      video?.removeEventListener("loadeddata", draw);
    };
  }, [draw, ref]);
  useEffect(() => {
    const video = ref.current;
    if (!playing) return video ? onEachPicture(video, draw) : undefined;
    let frame = requestAnimationFrame(function tick() {
      draw();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [draw, playing, ref]);

  return (
    <canvas
      ref={canvas}
      width={540}
      height={960}
      role="img"
      aria-label={t("cut.upright.preview")}
      className={cn("block rounded-lg bg-night", className)}
    />
  );
}
