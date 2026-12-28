import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { api } from "../../../lib/api";
import { useI18n } from "../../../lib/i18n";
import type { AppSettings } from "../../../lib/types";
import { cn } from "../../../lib/utils";
import { usesCode } from "../../../overlay/code/options";
import type { Problem } from "../../../overlay/code/protocol";
import type { StreamCounter } from "../../../overlay/counter";
import type { Surface } from "../../../overlay/look";
import {
  mountPreview,
  type Preview,
  type Replay,
} from "../../../overlay/preview";
import { mountPage } from "../../../overlay/remote";
import { cutOut, SCREEN, type Region } from "./scenes";

export type PreviewHandle = Pick<Preview, "replay" | "exit">;

/** What the streamer's code has to say while it runs in the preview. */
export interface Report {
  onStart(): void;
  onProblem(problem: Problem): void;
}

interface Props {
  surface: Surface;
  settings: AppSettings;
  region: Region;
  /** The stream behind the overlay; without one, only the overlay is drawn. */
  picture?: string;
  /** The streamer's own; without any, the counter shows examples. */
  counters?: readonly StreamCounter[];
  /** One short example that fills the space. */
  card?: boolean;
  report?: Report;
  /** Where on the stream it was drawn, whenever that changes; code of the streamer does not tell. */
  onPlaced?: (place: Region) => void;
  /** Takes the place of the streamer's page when it does not open. */
  closed?: ReactNode;
  className?: string;
  ref?: Ref<PreviewHandle>;
}

/** An overlay over a picture of the stream, drawn by the same code that runs in OBS. */
export default function OverlayPreview(props: Props) {
  const { surface, region, picture, card, className } = props;
  const { width, height } = region;
  const Drawing = card ? Drawn : Live;
  return (
    <div
      aria-hidden
      className={cn("relative w-full overflow-hidden", className)}
      style={{
        aspectRatio: `${width} / ${height}`,
        ...(picture && cutOut(picture, region)),
      }}
    >
      <Drawing key={surface} {...props} />
    </div>
  );
}

interface DrawingProps extends Props {
  /** Which alert is up, which whatever takes the place of this drawing also shows. */
  asked?: RefObject<Replay | null>;
}

/** Goes from one way of drawing to the other as code of the streamer comes and goes. */
function Live(props: Props) {
  const asked = useRef<Replay>(null);
  const Drawing = usesCode(props.settings.overlayCode, props.surface)
    ? Framed
    : Drawn;
  return <Drawing {...props} asked={asked} />;
}

function useHandle(
  { ref, asked }: DrawingProps,
  view: { current: Preview | null },
) {
  useImperativeHandle(ref, () => ({
    replay(options) {
      if (asked && options?.kind) asked.current = { ...options, quiet: true };
      view.current?.replay(options);
    },
    exit: () => view.current?.exit(),
  }));
}

function Drawn(props: DrawingProps) {
  const { surface, settings, region, counters, card, asked } = props;
  const { locale } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<Preview | null>(null);
  const latest = useRef({ settings, counters });
  const { width, height } = region;

  useLayoutEffect(() => {
    latest.current = { settings, counters };
    view.current?.update(settings, counters);
  }, [settings, counters]);
  useLayoutEffect(() => {
    const preview = mountPreview(host.current!, surface, locale, {
      width,
      height,
      card,
      media: (file) => api.overlayMedia(file),
    });
    preview.update(latest.current.settings, latest.current.counters);
    if (asked?.current) preview.replay(asked.current);
    view.current = preview;
    return () => {
      view.current = null;
      preview.remove();
    };
  }, [surface, locale, width, height, card, asked]);
  useHandle(props, view);
  usePlaced(host, props);
  useRest(host, card);
  return <div ref={host} className="absolute inset-0" />;
}

/** The boxes viewers see, in every kind of overlay. */
const BOXES = ".msg, .list.ov-box, .alert, .card, .counter";

function usePlaced(
  host: RefObject<HTMLDivElement | null>,
  { region, onPlaced }: DrawingProps,
) {
  const latest = useRef({ region, onPlaced });
  useLayoutEffect(() => {
    latest.current = { region, onPlaced };
  });
  const asked = !!onPlaced;
  useEffect(() => {
    if (!asked) return;
    const stage = host.current!;
    const root = stage.shadowRoot!;
    const sizes = new ResizeObserver(() => soon());
    const watched = new WeakSet<Element>();
    let frame = 0;
    const measure = () => {
      const { region, onPlaced } = latest.current;
      const boxes = [...root.querySelectorAll(BOXES)];
      // Letters that arrive late change the size of what is inside.
      for (const box of boxes)
        if (!watched.has(box)) {
          watched.add(box);
          sizes.observe(box);
        }
      const seen = boxes
        .map((box) => box.getBoundingClientRect())
        .filter(({ width, height }) => width && height);
      const from = stage.getBoundingClientRect();
      if (!seen.length || !from.width) return;
      const scale = region.width / from.width;
      const left = Math.min(...seen.map((box) => box.left));
      const top = Math.min(...seen.map((box) => box.top));
      onPlaced?.({
        x: region.x + (left - from.left) * scale,
        y: region.y + (top - from.top) * scale,
        width: (Math.max(...seen.map((box) => box.right)) - left) * scale,
        height: (Math.max(...seen.map((box) => box.bottom)) - top) * scale,
      });
    };
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const changes = new MutationObserver(soon);
    changes.observe(root, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
    sizes.observe(stage);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
    };
  }, [host, asked]);
}

/** What never stops moving rests while another program has the focus, as in the rest of the app. */
function useRest(host: RefObject<HTMLDivElement | null>, card?: boolean) {
  useEffect(() => {
    if (card) return;
    const root = host.current!.shadowRoot!;
    const rims = () => root.querySelectorAll<SVGSVGElement>(".ov-rim");
    let resting: Animation[] = [];
    const rest = () => {
      resting = root
        .getAnimations()
        .filter(
          (motion) =>
            motion.playState === "running" &&
            motion.effect?.getComputedTiming().endTime === Infinity,
        );
      for (const motion of resting) motion.pause();
      for (const rim of rims()) rim.pauseAnimations();
    };
    const wake = () => {
      for (const motion of resting) motion.play();
      resting = [];
      for (const rim of rims()) rim.unpauseAnimations();
    };
    window.addEventListener("blur", rest);
    window.addEventListener("focus", wake);
    return () => {
      window.removeEventListener("blur", rest);
      window.removeEventListener("focus", wake);
    };
  }, [host, card]);
}

/** Longer than this and the page is not coming. */
const PATIENCE = 8000;

/** The whole page of OBS in a frame, moved and shrunk until only the region shows. */
function Framed(props: DrawingProps) {
  const { surface, settings, region, counters, report, asked, closed } = props;
  const { t, locale } = useI18n();
  const frame = useRef<HTMLIFrameElement>(null);
  const view = useRef<Preview | null>(null);
  const latest = useRef({ settings, counters, report });
  const [scale, setScale] = useState(0);
  const [state, setState] = useState<"opening" | "open" | "closed">("opening");
  const { x, y, width } = region;

  useLayoutEffect(() => {
    const stage = frame.current!.parentElement!;
    const fit = () => setScale(stage.clientWidth / width);
    const watcher = new ResizeObserver(fit);
    watcher.observe(stage);
    fit();
    return () => watcher.disconnect();
  }, [width]);
  useLayoutEffect(() => {
    latest.current = { settings, counters, report };
  });
  useLayoutEffect(
    () => view.current?.update(settings, counters),
    [settings, counters],
  );
  useEffect(() => {
    let gone = false;
    const late = setTimeout(() => setState("closed"), PATIENCE);
    void api
      .overlayPage(surface)
      .catch(() => null)
      .then((address) => {
        if (gone) return;
        if (!address) return setState("closed");
        const page = mountPage(frame.current!, `${address}&lang=${locale}`, {
          media: (file) => api.overlayMedia(file),
          onReady() {
            clearTimeout(late);
            setState("open");
            latest.current.report?.onStart();
          },
          onStart: () => latest.current.report?.onStart(),
          onProblem: (problem) => latest.current.report?.onProblem(problem),
        });
        page.update(latest.current.settings, latest.current.counters);
        if (asked?.current) page.replay(asked.current);
        view.current = page;
      });
    return () => {
      gone = true;
      clearTimeout(late);
      view.current?.remove();
      view.current = null;
    };
  }, [surface, locale, asked]);
  useHandle(props, view);
  return (
    <>
      <iframe
        ref={frame}
        title="Overlay"
        tabIndex={-1}
        allow="autoplay"
        // A page of another colour scheme would get an opaque background.
        className="pointer-events-none absolute left-0 top-0 origin-top-left border-0 bg-transparent [color-scheme:light]"
        style={{
          ...SCREEN,
          maxWidth: "none",
          transform: `scale(${scale}) translate(${-x}px,${-y}px)`,
        }}
      />
      {state === "closed" &&
        (closed ?? (
          <p className="absolute inset-0 grid place-items-center bg-night/80 p-6 text-center text-sm font-bold text-ink">
            {t("chat.overlay.preview.closed")}
          </p>
        ))}
    </>
  );
}
