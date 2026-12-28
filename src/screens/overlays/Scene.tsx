import { EyeOff } from "lucide-react";
import {
  lazy,
  Suspense,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { useT } from "../../lib/i18n";
import { isOn } from "../../lib/overlayParts";
import {
  freeCorner,
  guessBox,
  nameSide,
  onScreen,
  pickingOrder,
  STREAM,
  type Box,
  type Boxes,
} from "../../lib/overlayScene";
import type { AppSettings } from "../../lib/types";
import { useCounters } from "../../lib/useCounters";
import { cn } from "../../lib/utils";
import { usesCode } from "../../overlay/code/options";
import { SURFACES, type Surface } from "../../overlay/look";
import { cutOut, SCENES } from "../chat/look/scenes";
import { AirBadge } from "./AirLine";

const OverlayPreview = lazy(() => import("../chat/look/OverlayPreview"));

const WHOLE = { x: 0, y: 0, ...STREAM };
const GAME = cutOut(SCENES.night, WHOLE);

const onVisibility = (changed: () => void) => {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
};
const useWindowShown = () =>
  useSyncExternalStore(onVisibility, () => !document.hidden);

const part = (at: number, all: number) => `${(at / all) * 100}%`;
/** A little outside the overlay, and never outside the picture. */
const around = (at: number, all: number) =>
  `max(3px, calc(${part(at, all)} - 8px))`;

/** The four overlays over a game, drawn the way OBS gets them. A click on one picks it. */
export function Scene({
  settings,
  chosen,
  onChoose,
  open,
  covered,
  waiting,
}: {
  settings: AppSettings;
  chosen: Surface;
  onChoose: (surface: Surface) => void;
  /** Whether the pages are up, which code of the streamer needs to be drawn. */
  open: boolean;
  /** Something is over the whole screen, and nobody would see them move. */
  covered: boolean;
  /** Viewers still have the look from before. */
  waiting: boolean;
}) {
  const t = useT();
  const windowShown = useWindowShown();
  const all = useCounters();
  const counters = useMemo(() => all.filter(({ shown }) => shown), [all]);
  const [drawn, setDrawn] = useState<Boxes>({});
  const [pointed, setPointed] = useState<Surface | null>(null);

  const boxes: Boxes = {};
  for (const surface of SURFACES) {
    const box = usesCode(settings.overlayCode, surface)
      ? guessBox(settings, surface)
      : drawn[surface];
    if (box) boxes[surface] = onScreen(box);
  }
  const name = (surface: Surface) => t(`chat.overlay.block.${surface}`);
  /** Viewers do not get it, so it is only here to be found. */
  const unseen = (surface: Surface) =>
    !isOn(settings, surface) || (surface === "counter" && !counters.length);

  return (
    <div
      role="group"
      aria-label={t("overlays.scene")}
      className="relative w-full select-none overflow-hidden rounded-lg bg-night"
      style={{ aspectRatio: `${STREAM.width} / ${STREAM.height}`, ...GAME }}
    >
      {windowShown && !covered && (
        <Suspense>
          {SURFACES.map((surface) => (
            <div
              key={surface}
              className={cn(
                "pointer-events-none absolute inset-0 transition-[opacity,filter] duration-150",
                surface === chosen && "z-10",
                unseen(surface) &&
                  (surface === chosen ? "opacity-60" : "opacity-25 grayscale"),
              )}
            >
              <OverlayPreview
                // Code of the streamer opens from the pages, so it is tried again once they are up.
                key={`${open && usesCode(settings.overlayCode, surface)}`}
                surface={surface}
                settings={settings}
                region={WHOLE}
                counters={counters}
                onPlaced={(box) =>
                  setDrawn((boxes) => ({ ...boxes, [surface]: box }))
                }
                closed={<OwnCode box={guessBox(settings, surface)} />}
              />
            </div>
          ))}
        </Suspense>
      )}
      {pickingOrder(boxes).map((surface) => {
        const box = boxes[surface];
        return (
          box && (
            <button
              key={surface}
              type="button"
              // The names over the picture do the same for the keyboard.
              tabIndex={-1}
              aria-pressed={surface === chosen}
              aria-label={t("overlays.scene.pick", { name: name(surface) })}
              onClick={() => onChoose(surface)}
              onPointerEnter={() => setPointed(surface)}
              onPointerLeave={() => setPointed(null)}
              className="absolute z-20 cursor-pointer outline-none before:absolute before:-inset-2"
              style={placed(box)}
            />
          )
        );
      })}
      {([pointed, chosen] as const).map((surface, i) => {
        const box = surface && boxes[surface];
        return (
          box &&
          (i === 1 || surface !== chosen) && (
            <Frame
              key={i}
              box={box}
              name={name(surface)}
              unseen={unseen(surface)}
              faint={surface !== chosen}
            />
          )
        );
      })}
      {waiting && <AirBadge waiting corner={freeCorner(settings)} />}
    </div>
  );
}

const placed = ({ x, y, width, height }: Box): CSSProperties => ({
  left: part(x, STREAM.width),
  top: part(y, STREAM.height),
  width: part(width, STREAM.width),
  height: part(height, STREAM.height),
});

function Frame({
  box,
  name,
  unseen,
  faint,
}: {
  box: Box;
  name: string;
  unseen: boolean;
  faint: boolean;
}) {
  const { x, y, width, height } = box;
  const side = nameSide(box);
  const onTheRight = x + width / 2 > STREAM.width / 2;
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute z-30 rounded-lg border-2 border-white",
        faint && "opacity-60",
      )}
      style={{
        left: around(x, STREAM.width),
        top: around(y, STREAM.height),
        right: around(STREAM.width - x - width, STREAM.width),
        bottom: around(STREAM.height - y - height, STREAM.height),
      }}
    >
      <span
        className={cn(
          "absolute flex items-center gap-1 whitespace-nowrap rounded-sm bg-white px-1.5 text-[11px] font-bold leading-5 text-night",
          onTheRight ? "right-2" : "left-2",
          { top: "-top-2.5", bottom: "-bottom-2.5", inside: "top-1.5" }[side],
        )}
      >
        {unseen && <EyeOff className="size-3" strokeWidth={2.6} />}
        {name}
      </span>
    </span>
  );
}

/** Stands for a page of the streamer that only opens while the overlays are on. */
function OwnCode({ box }: { box: Box }) {
  const t = useT();
  return (
    <span
      className="absolute grid place-items-center rounded-md bg-night/70 px-2 text-center text-xs font-bold text-white"
      style={placed(onScreen(box))}
    >
      {t("overlays.scene.code")}
    </span>
  );
}
