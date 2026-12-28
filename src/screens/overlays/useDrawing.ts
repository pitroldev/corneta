import { useEffect, useState } from "react";
import { loadLetters } from "../../lib/canvasText";
import type { Letters } from "../../lib/types";

const ignore = () => {};

/**
 * Keeps a canvas drawn, and draws it again once the letters load, so `draw` must keep its identity
 * between renders. `onError` gets null when this computer gives no canvas at all.
 */
export function useDrawing(
  draw: (context: CanvasRenderingContext2D) => void,
  letters: Letters,
  onError: (error: unknown) => void = ignore,
) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!canvas) return;
    // Some graphics drivers never hand back what the GPU drew, and the image is copied and saved.
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return onError(null);
    let gone = false;
    const paint = () => {
      if (gone) return;
      try {
        draw(context);
      } catch (error) {
        onError(error);
      }
    };
    paint();
    void loadLetters(letters).then(paint);
    return () => {
      gone = true;
    };
  }, [canvas, draw, letters, onError]);
  return [canvas, setCanvas] as const;
}
