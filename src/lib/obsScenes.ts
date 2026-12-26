import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { obsFailure, obsHelpKind } from "./obsErrors";
import type { ObsScenes } from "./types";

const LOOK_AGAIN_MS = 3_000;

/**
 * OBS's scenes with a picture of each. It looks again when the streamer comes back from OBS.
 * As a backdrop, only the one on air gets a picture, without Corneta's overlays.
 */
export function useObsScenes(enabled: boolean, backdrop = false) {
  const [list, setList] = useState<ObsScenes | null>(null);
  const [problem, setProblem] = useState<"closed" | "unlinked" | null>(null);
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const mounted = useRef(true);

  const takePictures = useCallback(
    (scenes: string[]) =>
      api.obsScenePictures(
        scenes,
        (scene, picture) => {
          if (mounted.current)
            setPictures((all) => ({ ...all, [scene]: picture }));
        },
        !backdrop,
      ),
    [backdrop],
  );

  useEffect(() => {
    if (!enabled) return;
    mounted.current = true;
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      if (busy) return;
      busy = true;
      clearTimeout(timer);
      try {
        const next = await api.obsScenes();
        if (!mounted.current) return;
        setList(next);
        setProblem(null);
        // OBS answers before it finishes opening the collection, which always has a scene.
        if (!next.scenes.length)
          timer = setTimeout(() => void look(), LOOK_AGAIN_MS);
        const rest = backdrop
          ? []
          : next.scenes.filter((scene) => scene !== next.onAir);
        const first = next.onAir === null ? [] : [next.onAir];
        // The list is worth showing without its pictures.
        await takePictures([...first, ...rest]).catch(() => {});
      } catch (e) {
        const silent = obsHelpKind(obsFailure(e).code) === "notFound";
        const env = silent && (await api.obsEnvironment().catch(() => null));
        if (!mounted.current) return;
        setProblem(silent && !(env && env.running) ? "closed" : "unlinked");
        // Any other failure needs a setting changed first.
        if (silent) timer = setTimeout(() => void look(), LOOK_AGAIN_MS);
      } finally {
        busy = false;
      }
    };
    const onFocus = () => void look();
    void look();
    window.addEventListener("focus", onFocus);
    return () => {
      mounted.current = false;
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, backdrop, takePictures]);

  return { list, problem, pictures, takePictures };
}
