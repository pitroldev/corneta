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
  captions: { src: string; lang: string; label: string };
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
  // Shows which of the page's chapter links the video is in.
  const follow = () => {
    const now = (video.current?.currentTime ?? 0) + 0.2;
    let current: Element | undefined;
    for (const link of document.querySelectorAll("[data-video-seek]")) {
      link.removeAttribute("aria-current");
      if (Number(link.getAttribute("data-video-seek")) <= now) current = link;
    }
    current?.setAttribute("aria-current", "step");
  };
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
    <div ref={frame} id="video" className="b-video">
      {/* The poster shows through the video. Some browsers load a first frame without being asked,
          so under the cover the video is transparent. */}
      <Image
        src={poster.src}
        width={poster.width}
        height={poster.height}
        alt=""
        sizes="(max-width: 1180px) 100vw, 1120px"
      />
      <video
        ref={video}
        style={hydrated && covered ? { opacity: 0 } : undefined}
        tabIndex={hydrated && covered ? -1 : 0}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onError={({ target, currentTarget }) => {
          // React delivers the errors of each <source> here too, and only the last one is final.
          const last = currentTarget.querySelector("source:last-of-type");
          if (!covered && (target === currentTarget || target === last))
            recover("failed");
        }}
        onPause={() => setWaiting(false)}
        onTimeUpdate={follow}
        controls={!hydrated || !covered}
        playsInline
        preload="none"
        aria-label={copy.videoLabel}
        onPlay={() => {
          setFailure(null);
          setCovered(false);
        }}
      >
        <source src={webm} type='video/webm; codecs="av01.0.09M.08, opus"' />
        <source src={mp4} type="video/mp4" />
        <track
          kind="captions"
          src={captions.src}
          srcLang={captions.lang}
          label={captions.label}
        />
      </video>

      {waiting && (
        <span className="b-video-news" role="status">
          {copy.waiting}
        </span>
      )}
      {failure && (
        <span className="b-video-news" role="status">
          {copy[failure]}
        </span>
      )}
      {covered && (
        <button
          type="button"
          className="b-video-cover"
          ref={cover}
          onClick={() => play(failure ? chapter.current : undefined)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 2.5v19L21.5 12z" />
          </svg>
          <span>
            {failure ? copy.retry : copy.play} · {copy.duration}
          </span>
        </button>
      )}
      <noscript>
        {/* Chrome paints its controls grey until the video loads, which would hide the poster. */}
        <style>
          {
            ".b-video-cover{display:none}.b-video>video::-webkit-media-controls{background:none!important}"
          }
        </style>
      </noscript>
    </div>
  );
}
