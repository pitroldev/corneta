"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";

const noSubscription = () => () => {};

export type HeroVideoCopy = {
  waiting: string;
  play: string;
  retry: string;
  blocked: string;
  failed: string;
  duration: string;
  videoLabel: string;
};

// The native <video> works without JavaScript; the cover and the page's "watch it" links
// (data-video-seek="<seconds>") are enhancements on top of it.
export function HeroVideo({
  webm,
  mp4,
  poster,
  captions,
  copy,
}: {
  webm: string;
  mp4: string;
  poster: { src: string; width: number; height: number };
  captions: { src: string; lang: string; label: string; on: boolean };
  copy: HeroVideoCopy;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [waiting, setWaiting] = useState(false);
  const [covered, setCovered] = useState(true);
  const [failure, setFailure] = useState<"blocked" | "failed" | null>(null);
  const chapter = useRef<number | undefined>(undefined);
  const cover = useRef<HTMLButtonElement>(null);
  const recover = useCallback((reason: "blocked" | "failed") => {
    setWaiting(false);
    setCovered(true);
    setFailure(reason);
    requestAnimationFrame(() => {
      if (
        document.activeElement === video.current ||
        document.activeElement === document.body
      )
        cover.current?.focus({ preventScroll: true });
    });
  }, []);
  const seek = useRef<AbortController | null>(null);
  useEffect(() => () => seek.current?.abort(), []);
  // False on the server and during hydration, so the no-JS markup keeps the native controls.
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

  const play = useCallback(
    (at?: number) => {
      const v = video.current;
      if (!v) return;
      chapter.current = at;
      setFailure(null);
      setCovered(false);
      seek.current?.abort();
      if (v.error) v.load();
      const controller = (seek.current = new AbortController());
      if (at != null) {
        const apply = () => {
          v.currentTime = Math.min(at, v.duration || at);
        };
        if (v.readyState >= 1) apply();
        else
          v.addEventListener("loadedmetadata", apply, {
            once: true,
            signal: controller.signal,
          });
      }
      setWaiting(true);
      requestAnimationFrame(() => {
        if (!controller.signal.aborted) v.focus({ preventScroll: true });
      });
      void v.play().catch((error: unknown) => {
        if (!controller.signal.aborted) {
          if (
            error instanceof DOMException &&
            error.name === "AbortError" &&
            !v.error
          ) {
            setWaiting(false);
            return;
          }
          recover(
            error instanceof DOMException && error.name === "NotAllowedError"
              ? "blocked"
              : "failed",
          );
        }
      });
    },
    [recover],
  );

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.(
        "[data-video-seek]",
      );
      if (!link) return;
      event.preventDefault();
      const at = Number(link.getAttribute("data-video-seek"));
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      frame.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "center",
      });
      play(Number.isFinite(at) ? at : undefined);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [play]);

  return (
    <div
      ref={frame}
      id="video"
      className="relative aspect-video scroll-mt-28 overflow-hidden rounded-[14px] border-[3px] border-ink bg-night shadow-[10px_10px_0_0_var(--ink)] max-[760px]:shadow-[6px_6px_0_0_var(--ink)]"
    >
      {/* The poster is the page's largest paint: a responsive, preloaded image shows through
          the video, which stays transparent until it has frames, even without JavaScript. */}
      <Image
        src={poster.src}
        width={poster.width}
        height={poster.height}
        alt=""
        preload
        fetchPriority="high"
        sizes="(max-width: 1172px) calc(100vw - 2rem), 1140px"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <video
        ref={video}
        tabIndex={0}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onError={() => recover("failed")}
        onPause={() => setWaiting(false)}
        className="relative h-full w-full"
        controls={!hydrated || !covered}
        playsInline
        preload="none"
        aria-label={copy.videoLabel}
        onPlay={() => {
          setFailure(null);
          setCovered(false);
        }}
      >
        <source src={webm} type='video/webm; codecs="av01.0.08M.08, opus"' />
        <source src={mp4} type="video/mp4" />
        <track
          kind="captions"
          src={captions.src}
          srcLang={captions.lang}
          label={captions.label}
          default={captions.on}
        />
      </video>

      {waiting && (
        <span
          className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-fit rounded bg-night px-4 py-2 text-cream"
          role="status"
        >
          {copy.waiting}
        </span>
      )}
      {failure && (
        <span
          role="status"
          className="absolute inset-x-4 bottom-4 z-10 rounded-md bg-paper-raised p-2 text-center text-sm text-ink"
        >
          {copy[failure]}
        </span>
      )}
      {covered && (
        <button
          type="button"
          className="hero-video-cover group @container absolute inset-0 block cursor-pointer overflow-hidden focus-visible:outline-none"
          ref={cover}
          onClick={() => play(failure ? chapter.current : undefined)}
        >
          <span
            aria-hidden
            className="absolute inset-0 bg-night/80 transition-colors duration-200 group-hover:bg-night/70"
          />
          {/* Pinned over the poster's brass Corneta logo (centered at 47.9% × 44.1%, ~9.6% wide)
              and, with the label, over the "Corneta" word below it (57.9%), so neither peeks out. */}
          <span className="absolute top-[44.1%] left-[47.9%] -translate-x-1/2 -translate-y-1/2">
            <span className="grid size-[max(60px,10cqw)] -rotate-6 place-items-center rounded-[14px] border-[3px] border-ink bg-brass text-brass-ink shadow-[6px_6px_0_0_var(--ink)] transition-transform duration-150 group-hover:-rotate-3 group-active:translate-x-1 group-active:translate-y-1 group-active:shadow-none group-focus-visible:outline-[4px] group-focus-visible:outline-offset-4 group-focus-visible:outline-tomato [&>svg]:ml-[8%] [&>svg]:size-[44%] [&>svg]:fill-current">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M4 3q0-2 2-1L22 11q2 1 0 2L6 22q-2 1-2-1Z" />
              </svg>
            </span>
          </span>
          <span className="absolute top-[57.9%] left-[47.9%] -translate-x-1/2 -translate-y-1/2 rotate-[1.5deg] rounded-sm bg-paper-raised px-3 py-[max(4px,0.5cqw)] font-display text-[clamp(0.72rem,1.4cqw,1rem)] font-extrabold whitespace-nowrap text-ink shadow-[3px_3px_0_0_var(--ink)] max-[560px]:top-[calc(44.1%+52px)] max-[560px]:translate-y-0">
            {failure ? copy.retry : copy.play} · {copy.duration}
          </span>
        </button>
      )}
      <noscript>
        <style>{".hero-video-cover{display:none}"}</style>
      </noscript>
    </div>
  );
}
