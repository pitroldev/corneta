import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useReplaySource } from "../../../components/replay/useReplaySource";
import { createReplaySeeker } from "../../../components/replay/videoSeek";
import { sessionOf, type CutRange } from "../../../lib/export/cuts";
import { createPlaybackClock } from "../../../lib/playbackClock";
import {
  isPlayableCodec,
  pointAtGlobal,
  type ReplayIndex,
} from "../../../lib/replay";

export type CutVideoState =
  "loading" | "preparing" | "missing" | "failed" | "unsupported" | "ready";

/** Closer to the end than this, watching starts over instead of going on. */
const NEARLY_OVER_MS = 300;

/**
 * The recording under a cut: shows any instant of it, and plays a stretch of it even when that
 * goes from one file into the next.
 */
export function useCutVideo(replay: ReplayIndex, firstMs: number) {
  const ref = useRef<HTMLVideoElement>(null);
  const noPreview = useRef<HTMLVideoElement>(null);
  const [seeker] = useState(createReplaySeeker);
  /** Where the playback is, or null while the picture is of something else. */
  const [clock] = useState(createPlaybackClock);
  const [file, setFile] = useState(
    () => pointAtGlobal(replay, firstMs)?.index ?? 0,
  );
  const [playing, setPlaying] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const [size, setSize] = useState({ width: 1920, height: 1080 });
  /** What was asked for and the video does not show yet. Only the last request matters. */
  const wanted = useRef<{ ms: number; play: boolean } | null>({
    ms: firstMs,
    play: false,
  });
  const until = useRef(Infinity);

  const segment = replay.segments[Math.min(file, replay.segments.length - 1)];
  const playable = isPlayableCodec(segment.codec);
  const source = useReplaySource(
    sessionOf(segment.path),
    playable ? segment.path : undefined,
    ref,
    noPreview,
    () => {
      const video = ref.current;
      if (!video || video.readyState < 1 || !video.getAttribute("src")) return;
      const { starts } = now.current.replay;
      wanted.current ??= {
        ms: starts[now.current.file] + seeker.position(video) * 1000,
        play: !video.paused,
      };
    },
  );
  const { url } = source;
  const now = useRef({ replay, file, url });
  useLayoutEffect(() => {
    now.current = { replay, file, url };
  });

  const apply = useCallback(() => {
    const video = ref.current;
    const want = wanted.current;
    const { replay, file, url } = now.current;
    if (!video || !want || !url || video.getAttribute("src") !== url) return;
    const point = pointAtGlobal(replay, want.ms);
    // One at a time: a drag asks for more instants than the video can show.
    if (!point || point.index !== file || video.seeking) return;
    if (!seeker.seek(video, point.localSec)) return;
    wanted.current = null;
    if (want.play) void video.play().catch(() => setPlaying(false));
  }, [seeker]);

  const go = useCallback(
    (ms: number, play: boolean) => {
      wanted.current = { ms, play };
      // Asked even when it is the open one: a request for another file may still be on its way.
      setFile(pointAtGlobal(now.current.replay, ms)?.index ?? 0);
      apply();
    },
    [apply],
  );

  const stop = useCallback(() => {
    if (wanted.current?.play) wanted.current.play = false;
    ref.current?.pause();
    setPlaying(false);
  }, []);

  /** Stops at an instant. A mark shows on the strip where that is, and playing goes on from it. */
  const show = useCallback(
    (ms: number, mark = false) => {
      const at = Math.min(now.current.replay.totalMs, Math.max(0, ms));
      stop();
      clock.set(mark ? at : null);
      go(at, false);
    },
    [clock, go, stop],
  );

  const play = useCallback(
    ({ startMs, endMs }: CutRange) => {
      const at = clock.getSnapshot();
      const goesOn =
        at !== null && at >= startMs && at < endMs - NEARLY_OVER_MS;
      until.current = endMs;
      setPlaying(true);
      go(goesOn ? at : startMs, true);
    },
    [clock, go],
  );

  const follow = useCallback(() => {
    const video = ref.current;
    if (!video || video.paused || video.seeking || wanted.current) return;
    const { replay, file } = now.current;
    const ms = replay.starts[file] + video.currentTime * 1000;
    if (ms < until.current) {
      clock.set(ms);
      return;
    }
    stop();
    clock.set(null);
  }, [clock, stop]);

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      follow();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [follow, playing]);

  const state: CutVideoState = !playable
    ? "unsupported"
    : source.status?.state === "missing"
      ? "missing"
      : source.status?.state === "preparing" &&
          (source.status.reason !== "background" || !url || failedUrl === url)
        ? "preparing"
        : source.sourceError || (!!url && failedUrl === url)
          ? "failed"
          : url && loadedUrl === url
            ? "ready"
            : "loading";

  const events = useMemo(
    () => ({
      onLoadedMetadata: () => {
        const video = ref.current;
        if (!video || video.getAttribute("src") !== now.current.url) return;
        setLoadedUrl(now.current.url);
        setFailedUrl(undefined);
        if (video.videoWidth && video.videoHeight)
          setSize({ width: video.videoWidth, height: video.videoHeight });
        // Some players stop at the metadata, and the picture is what this is for.
        video.preload = "auto";
        apply();
      },
      onLoadedData: apply,
      onCanPlay: apply,
      onSeeked: () => {
        const video = ref.current;
        if (video) seeker.settled(video);
        apply();
      },
      // The window may be hidden, and then nothing else notices the end of the cut.
      onTimeUpdate: follow,
      onEnded: () => {
        const { replay, file } = now.current;
        const next = replay.starts[file + 1];
        if (next !== undefined && next < until.current) go(next, true);
        else {
          stop();
          clock.set(null);
        }
      },
      onPlay: () => setPlaying(true),
      onPause: () => {
        // Going into the next file also pauses the video.
        if (!wanted.current?.play && !ref.current?.ended) setPlaying(false);
      },
      onError: () => {
        const { url } = now.current;
        if (url && ref.current?.getAttribute("src") === url) setFailedUrl(url);
      },
    }),
    [apply, clock, follow, go, seeker, stop],
  );

  const fileBytes = source.diagnostic?.transport?.fileBytes;
  return {
    ref,
    url,
    events,
    state,
    slow: source.slow,
    playing,
    clock,
    codec: segment.codec,
    /** Undefined until the file tells how big it is. */
    bytesPerSecond:
      fileBytes && (fileBytes * 1000) / Math.max(1, segment.endT - segment.t),
    size,
    show,
    play,
    stop,
    retry: source.retry,
  };
}

export type CutVideo = ReturnType<typeof useCutVideo>;
