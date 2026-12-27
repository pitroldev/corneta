"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { BARS, type BarId } from "./bars";
import { openClips, type FilmMedia } from "./clips";
import { Engine } from "./engine";
import { useCalm } from "./hooks";
import { Logo } from "./logo";

export interface BarsCopy {
  names: Record<BarId, string>;
  /** What the pill of a bar says, by `data-pill`. */
  pills: Record<string, string>;
}

/** The seven bars, shared by every section of the page. */
export function BarsLayer({
  copy,
  media,
}: {
  copy: BarsCopy;
  media: FilmMedia;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine>(null);
  const setup = useRef({ copy, media });
  const calm = useCalm();

  useEffect(() => {
    const close = openClips(setup.current.media);
    const running = new Engine(layer.current!, setup.current.copy.pills);
    engine.current = running;
    running.start();
    return () => {
      running.stop();
      close();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    if (engine.current) engine.current.calm = calm;
    document.documentElement.toggleAttribute("data-calm", calm);
  }, [calm]);

  return (
    <div ref={layer} className="b-layer" aria-hidden="true">
      {BARS.map(({ id, color, mark }) => (
        <div
          key={id}
          className="b-bar"
          style={{ "--c": color, "--m": mark } as CSSProperties}
        >
          <span className="b-cap">
            <Logo id={id} />
            <b>{copy.names[id]}</b>
          </span>
          <canvas width={1} height={1} />
          <span className="b-pill">
            <i />
            <b data-pill-text="" />
          </span>
        </div>
      ))}
    </div>
  );
}
