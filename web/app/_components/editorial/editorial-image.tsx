"use client";

import Image, { type ImageProps } from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  X,
  ZoomIn,
} from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  covers,
  EXPORT_SCALE,
  FIT,
  focusOn,
  openingZoom,
  sizeAt,
  ZOOM_LEVELS,
  type PictureMark,
  type Point,
} from "@/lib/editorial/picture-view";

type ImageSource = ImageProps["src"];

export interface EditorialImageProps {
  src: ImageSource;
  alt: string;
  width: number;
  height: number;
  marks?: readonly PictureMark[];
  caption?: string;
  source?: string;
  sourceHref?: string;
  version?: string;
  zoomLabel?: string;
  zoomCloseLabel?: string;
  zoomInLabel?: string;
  zoomOutLabel?: string;
  zoomFitLabel?: string;
  zoomPreviousLabel?: string;
  zoomNextLabel?: string;
  preload?: boolean;
  sizes?: string;
  quality?: number;
  className?: string;
}

/** The numbers of the list next to the picture, drawn over what each one is about. */
function Marks({
  marks,
  current,
}: {
  marks?: readonly PictureMark[];
  current?: number;
}) {
  if (!marks?.length) return null;
  return (
    <span className="editorial-image__marks" aria-hidden="true">
      {marks.map(({ box: [left, top, width, height], at }, index) => (
        <span
          key={index}
          data-at={at}
          data-current={index === current ? "" : undefined}
          style={
            {
              "--left": left,
              "--top": top,
              left: `${left}%`,
              top: `${top}%`,
              width: `${width}%`,
              height: `${height}%`,
            } as CSSProperties
          }
        >
          <b>{index + 1}</b>
        </span>
      ))}
    </span>
  );
}

/** Where a finger or a mouse touched the picture; nothing when it was opened in another way. */
function touchedPoint(
  { currentTarget, detail, clientX, clientY }: ReactMouseEvent<HTMLElement>,
  frame: HTMLElement | null,
): Point | undefined {
  if (detail === 0 || currentTarget !== frame) return undefined;
  const box = currentTarget.getBoundingClientRect();
  return {
    x: (clientX - box.left) / box.width,
    y: (clientY - box.top) / box.height,
  };
}

/** What the list right after a picture says about each of its numbers. */
function notesAfter(figure: Element | null | undefined): string[] {
  const list = figure?.nextElementSibling;
  return list?.classList.contains("editorial-pins")
    ? [...list.querySelectorAll("li")].map((item) => item.textContent ?? "")
    : [];
}

function boxesIn(viewport: HTMLElement | null) {
  const picture = viewport?.querySelector(".editorial-lightbox__picture");
  return viewport && picture
    ? {
        screen: viewport.getBoundingClientRect(),
        picture: picture.getBoundingClientRect(),
      }
    : null;
}

// Native dialog supplies focus isolation and restoration for the lightbox.
export function EditorialImage({
  src,
  alt,
  width,
  height,
  marks,
  caption,
  source,
  sourceHref,
  version,
  zoomLabel = "Ampliar imagem",
  zoomCloseLabel = "Fechar imagem ampliada",
  zoomInLabel = "Aumentar zoom",
  zoomOutLabel = "Diminuir zoom",
  zoomFitLabel = "Ajustar",
  zoomPreviousLabel = "Número anterior",
  zoomNextLabel = "Próximo número",
  preload = false,
  sizes = "(max-width: 760px) calc(100vw - 2rem), (max-width: 1180px) calc(100vw - 4rem), 760px",
  quality,
  className,
}: EditorialImageProps) {
  const [open, setOpen] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(FIT);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [notes, setNotes] = useState<readonly string[]>([]);
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  /** What stays in the middle of the screen while the picture grows, shrinks or moves. */
  const centerRef = useRef<Point>({ x: 0.5, y: 0.5 });
  const glideRef = useRef(false);
  const dragRef = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const dialogId = useId();
  const descriptionId = useId();
  const shown = sizeAt(zoomIndex, viewportSize, { width, height });

  const close = () => {
    setOpen(false);
    setZoomIndex(FIT);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const openImage = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const level = openingZoom(viewport, { width, height });
    const touched = touchedPoint(event, triggerRef.current);
    const first = Math.max(
      0,
      marks?.findIndex((mark) => touched && covers(mark, touched)) ?? 0,
    );
    const mark = marks?.[first];
    centerRef.current = mark
      ? focusOn(mark, sizeAt(level, viewport, { width, height }), viewport)
      : (touched ?? { x: 0, y: 0 });
    setNotes(notesAfter(triggerRef.current?.closest("figure")));
    setStep(first);
    setViewportSize(viewport);
    setZoomIndex(level);
    setOpen(true);
  };

  const keepCenter = () => {
    const boxes = boxesIn(viewportRef.current);
    if (!boxes) return;
    const { screen, picture } = boxes;
    centerRef.current = {
      x: (screen.left + screen.width / 2 - picture.left) / picture.width,
      y: (screen.top + screen.height / 2 - picture.top) / picture.height,
    };
  };

  const changeZoom = (index: number) => {
    keepCenter();
    setZoomIndex(Math.min(ZOOM_LEVELS.length - 1, Math.max(FIT, index)));
  };

  const goTo = (next: number) => {
    const mark = marks?.[next];
    if (!mark) return;
    centerRef.current = focusOn(mark, shown, viewportSize);
    glideRef.current = true;
    setStep(next);
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      Escape: close,
      "+": () => changeZoom(zoomIndex + 1),
      "=": () => changeZoom(zoomIndex + 1),
      "-": () => changeZoom(zoomIndex - 1),
      "0": () => changeZoom(FIT),
      ...(notes.length > 0 && {
        ArrowLeft: () => goTo(step - 1),
        ArrowRight: () => goTo(step + 1),
      }),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  const onResize = useEffectEvent(() => {
    keepCenter();
    setViewportSize({ width: window.innerWidth, height: window.innerHeight });
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!open) {
      if (dialog.open) dialog.close();
      return;
    }

    if (!dialog.open) dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keyDown = (event: KeyboardEvent) => onKeyDown(event);
    const resize = () => onResize();
    window.addEventListener("keydown", keyDown);
    window.addEventListener("resize", resize);
    requestAnimationFrame(() => {
      dialog.querySelector<HTMLButtonElement>("[data-lightbox-close]")?.focus();
    });

    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("resize", resize);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const glide =
      glideRef.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    glideRef.current = false;
    const frame = requestAnimationFrame(() => {
      const viewport = viewportRef.current;
      const boxes = boxesIn(viewport);
      if (!viewport || !boxes) return;
      const { screen, picture } = boxes;
      const { x, y } = centerRef.current;
      viewport.scrollBy({
        left:
          picture.left + picture.width * x - (screen.left + screen.width / 2),
        top:
          picture.top + picture.height * y - (screen.top + screen.height / 2),
        behavior: glide ? "smooth" : "auto",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, step, viewportSize, zoomIndex]);

  const stopDragging = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    event.currentTarget.removeAttribute("data-dragging");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <figure
      className={["editorial-image", className].filter(Boolean).join(" ")}
      style={{ maxWidth: `min(100%, ${Math.round(width / EXPORT_SCALE)}px)` }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="editorial-image__frame"
        aria-label={`${zoomLabel}: ${alt}`}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        onClick={openImage}
      >
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          preload={preload}
          quality={quality}
        />
        <Marks marks={marks} />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        className="editorial-lightbox"
        aria-label={`${zoomLabel}: ${alt}`}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClose={() => {
          setOpen(false);
          setZoomIndex(FIT);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {open && (
          <div className="editorial-lightbox__shell">
            <div className="editorial-lightbox__toolbar">
              <p>{zoomLabel}</p>
              <div className="editorial-lightbox__actions">
                <div
                  className="editorial-lightbox__zoom-controls"
                  role="group"
                  aria-label={zoomLabel}
                >
                  <button
                    type="button"
                    aria-label={zoomOutLabel}
                    aria-keyshortcuts="- 0"
                    disabled={zoomIndex === 0}
                    onClick={() => changeZoom(zoomIndex - 1)}
                  >
                    <Minus aria-hidden="true" />
                  </button>
                  <output aria-live="polite">
                    {zoomIndex === 0
                      ? zoomFitLabel
                      : `${Math.round(ZOOM_LEVELS[zoomIndex] * 100)}%`}
                  </output>
                  <button
                    type="button"
                    aria-label={zoomInLabel}
                    aria-keyshortcuts="+ ="
                    disabled={zoomIndex === ZOOM_LEVELS.length - 1}
                    onClick={() => changeZoom(zoomIndex + 1)}
                  >
                    <Plus aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  className="editorial-lightbox__close"
                  data-lightbox-close
                  aria-label={zoomCloseLabel}
                  onClick={close}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={viewportRef}
              className="editorial-lightbox__viewport"
              data-zoomed={zoomIndex > 0 ? "" : undefined}
              onPointerDown={(event) => {
                if (
                  event.pointerType !== "mouse" ||
                  event.button !== 0 ||
                  zoomIndex === 0
                )
                  return;
                dragRef.current = {
                  x: event.clientX,
                  y: event.clientY,
                  left: event.currentTarget.scrollLeft,
                  top: event.currentTarget.scrollTop,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.setAttribute("data-dragging", "");
                event.preventDefault();
              }}
              onPointerMove={(event) => {
                const drag = dragRef.current;
                if (!drag) return;
                event.currentTarget.scrollLeft =
                  drag.left - (event.clientX - drag.x);
                event.currentTarget.scrollTop =
                  drag.top - (event.clientY - drag.y);
              }}
              onPointerUp={stopDragging}
              onPointerCancel={stopDragging}
            >
              <div
                className="editorial-lightbox__canvas"
                onClick={(event) => {
                  if (event.target === event.currentTarget) close();
                }}
              >
                <span
                  className="editorial-lightbox__picture"
                  style={{ width: `${Math.round(shown.width)}px` }}
                  onDoubleClick={() =>
                    changeZoom(
                      zoomIndex === ZOOM_LEVELS.length - 1
                        ? FIT
                        : zoomIndex + 1,
                    )
                  }
                >
                  <Image
                    className="editorial-lightbox__image"
                    src={src}
                    alt={alt}
                    width={width}
                    height={height}
                    sizes="100vw"
                    quality={quality}
                    draggable={false}
                  />
                  <Marks
                    marks={marks}
                    current={notes.length > 0 ? step : undefined}
                  />
                </span>
              </div>
            </div>

            {notes.length > 0 ? (
              <div className="editorial-lightbox__tour">
                {notes.length > 1 ? (
                  <button
                    type="button"
                    aria-label={zoomPreviousLabel}
                    aria-keyshortcuts="ArrowLeft"
                    disabled={step === 0}
                    onClick={() => goTo(step - 1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                ) : null}
                <p aria-live="polite">
                  <b>{step + 1}</b>
                  <span>{notes[step]}</span>
                </p>
                {notes.length > 1 ? (
                  <button
                    type="button"
                    aria-label={zoomNextLabel}
                    aria-keyshortcuts="ArrowRight"
                    disabled={step === notes.length - 1}
                    onClick={() => goTo(step + 1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
            <p
              id={descriptionId}
              className={
                caption && notes.length === 0
                  ? "editorial-lightbox__description"
                  : "sr-only"
              }
            >
              {caption ?? alt}
            </p>
          </div>
        )}
      </dialog>

      <figcaption>
        {caption ? (
          <span className="editorial-image__caption">{caption}</span>
        ) : null}
        <span className="editorial-image__details">
          {source ? (
            sourceHref ? (
              <a href={sourceHref} rel="noreferrer noopener" target="_blank">
                {source}
              </a>
            ) : (
              <span>{source}</span>
            )
          ) : null}
          {version ? <span>{version}</span> : null}
          {/* The picture itself is the button that keyboards and screen readers get. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={openImage}
          >
            <ZoomIn aria-hidden="true" />
            {zoomLabel}
          </button>
        </span>
      </figcaption>
    </figure>
  );
}
