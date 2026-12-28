import { Slider } from "./Slider";
import { createPlaybackClock } from "../lib/playbackClock";
import {
  useSyncExternalStore,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  Flag,
  FolderOpen,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Scissors,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "../lib/api";
import { IS_MAC } from "../lib/api/runtime";
import { useConfirm } from "../lib/useConfirm";
import { useI18n } from "../lib/i18n";
import { toast } from "../lib/toast";
import { cn, errMsg } from "../lib/utils";
import {
  enhancedCodecLabel,
  epochAtGlobal,
  firstEnhancedCodecLabel,
  globalAtEpoch,
  hasEstimatedAnchor,
  hasUnplayableCodec,
  isPlayableCodec,
  pointAtGlobal,
  type ReplayIndex,
} from "../lib/replay";
import { slicesForGlobalRange } from "../lib/export/moments";
import type { SessionData, SessionMarker } from "../lib/types";
import { ReplayChatPanel } from "./ReplayChatPanel";
import {
  upperBoundChat,
  chatPageContains,
  type ChatPage,
} from "../lib/replayChatPage";
import { Select } from "./Select";
import { Button } from "./ui";
import { detachReplayVideo, useReplaySource } from "./replay/useReplaySource";
import { createReplaySeeker } from "./replay/videoSeek";
import { ReplayPreparationNotice } from "./replay/ReplayPreparationNotice";
import { ReplayLoadingDetails } from "./replay/ReplayLoadingDetails";

/** The nonce makes repeated seeks to the same timestamp observable. */
export interface SeekRequest {
  epoch: number;
  nonce: number;
}

export interface ReplayTick {
  t: number;
  color: string;
  label: string;
}

const PLAY_RATES = [0.5, 1, 1.5, 2] as const;

export function ReplayPlayer({
  data,
  sessionId,
  initialChatPage,
  idx,
  readChatPage,
  ticks,
  seek,
  onPlayhead,
  onMarkerAdded,
  onOffsetChange,
  onRecordingsDeleted,
}: {
  data: SessionData;
  sessionId: string;
  initialChatPage: ChatPage;
  idx: ReplayIndex;
  readChatPage?: (epoch: number) => Promise<ChatPage>;

  ticks: ReplayTick[];
  seek: SeekRequest | null;
  onPlayhead: (epoch: number | null) => void;
  onMarkerAdded: (marker: SessionMarker) => void;
  onOffsetChange: (offsetMs: number) => void;
  onRecordingsDeleted: () => void;
}) {
  const { t, fmt } = useI18n();
  const rateOptions = useMemo(
    () =>
      PLAY_RATES.map((playRate) => ({
        value: String(playRate),
        label: `${fmt.dec(playRate, playRate % 1 === 0 ? 0 : 1)}×`,
      })),
    [fmt],
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const sync = () =>
      setFullscreen(
        !!stageRef.current && document.fullscreenElement === stageRef.current,
      );
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const position = useMemo(createPlaybackClock, []);
  const currentMs = position.getSnapshot;
  const setGlobalMs = position.set;
  const [segIndex, setSegIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [offset, setOffset] = useState(data.offsetMs);
  const [hoverMs, setHoverMs] = useState<number | null>(null);

  const [clipFrom, setClipFrom] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const deleteStep = useConfirm();
  const [failedDeletion, setFailedDeletion] = useState<string | null>(null);
  const retryDeletion = failedDeletion === sessionId;
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showOffset, setShowOffset] = useState(false);
  const [previewSource, setPreviewSource] = useState<string>();
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const previewSeek = useRef(0);
  const lastHover = useRef(0);
  const appliedPreview = useRef<{
    video: HTMLVideoElement;
    target: number;
  } | null>(null);
  const seekPreview = (video: HTMLVideoElement) => {
    if (!Number.isFinite(video.duration) || video.seeking) return;
    const target = Math.min(
      previewSeek.current,
      Math.max(0, video.duration - 0.05),
    );
    if (
      appliedPreview.current?.video === video &&
      appliedPreview.current.target === target
    )
      return;
    appliedPreview.current = { video, target };
    if (Math.abs(video.currentTime - target) > 0.05) video.currentTime = target;
  };
  const lastPreviewSeek = useRef(0);
  const pendingSeek = useRef<{ sec: number; play: boolean } | null>(null);
  const [seeker] = useState(createReplaySeeker);
  const bindPreview = useCallback((node: HTMLVideoElement | null) => {
    if (previewRef.current !== node) detachReplayVideo(previewRef.current);
    previewRef.current = node;
  }, []);

  // Apply offset changes without reparsing the session to keep calibration responsive.
  const tuned = useMemo(() => ({ ...idx, offsetMs: offset }), [idx, offset]);

  const segment = tuned.segments[segIndex];
  const codecUnsupported = segment ? !isPlayableCodec(segment.codec) : false;
  const segmentEnhancedCodec = enhancedCodecLabel(segment?.codec);
  const sessionEnhancedCodec = firstEnhancedCodecLabel(tuned);
  const source = useReplaySource(
    sessionId,
    codecUnsupported ? undefined : segment?.path,
    videoRef,
    previewRef,
    () => {
      const video = videoRef.current;
      if (video && video.readyState >= 1 && video.getAttribute("src")) {
        pendingSeek.current ??= {
          sec: seeker.position(video),
          play: !video.paused,
        };
      }
    },
  );
  const src = source.url;
  const mediaState = codecUnsupported
    ? "unsupported"
    : source.status?.state === "preparing" &&
        (source.status.reason !== "background" || !src || failedUrl === src)
      ? "preparing"
      : source.status?.state === "missing"
        ? "missing"
        : source.sourceError || (!!src && failedUrl === src)
          ? "error"
          : src && loadedUrl === src
            ? "ready"
            : "loading";
  const canControl = mediaState === "ready";
  const truncated = data.recordings.some(
    (r) => r.reason && r.reason !== "stopped",
  );

  const emitPlayhead = useCallback(
    (g: number) => {
      onPlayhead(epochAtGlobal(tuned, g));
    },
    [onPlayhead, tuned],
  );

  /** Route all seek inputs through this function to keep video and cursor positions synchronized. */
  const seekGlobal = useCallback(
    (g: number, keepPlaying = playing) => {
      const clamped = Math.max(0, Math.min(tuned.totalMs, g));
      const p = pointAtGlobal(tuned, clamped);
      if (!p) return;
      setGlobalMs(clamped);
      emitPlayhead(clamped);
      const v = videoRef.current;
      if (p.index !== segIndex || !v || !seeker.seek(v, p.localSec)) {
        if (p.index !== segIndex) setSegIndex(p.index);
        else if (v) v.preload = "auto";
        pendingSeek.current = { sec: p.localSec, play: keepPlaying };
      } else {
        pendingSeek.current = null;
      }
    },
    [emitPlayhead, playing, seeker, segIndex, tuned, setGlobalMs],
  );

  const renewRecording = (prepare: boolean) => {
    setPreviewSource(undefined);
    setHoverMs(null);
    if (prepare) void source.prepare();
    else void source.retry();
  };

  useEffect(() => {
    if (!seek) return;
    const g = globalAtEpoch(tuned, seek.epoch);
    if (g == null) {
      toast.info(t("replay.seek.notRecorded"));
      return;
    }
    seekGlobal(g);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seek?.nonce]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v || v.readyState < 1) return;
    if (v.paused) void v.play().catch(() => setPlaying(false));
    else v.pause();
  }, []);

  // Scope shortcuts to the replay stage so Space still activates other report buttons.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el || !stageRef.current?.contains(el) || !canControl) return;
      if (
        el.closest(
          "a, input, textarea, select, [contenteditable='true'], [role='button'], [role='slider']",
        )
      )
        return;
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.key === " " && el.closest("button"))
      )
        return;
      const video = videoRef.current;
      if (!video || video.currentSrc !== src) return;
      const position = tuned.starts[segIndex] + seeker.position(video) * 1000;
      const step = e.shiftKey ? 60_000 : 10_000;
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          e.preventDefault();
          seekGlobal(position - step);
          break;
        case "ArrowRight":
          e.preventDefault();
          seekGlobal(position + step);
          break;
        case ",":
          e.preventDefault();
          seekGlobal(position - 1000 / 30);
          break;
        case ".":
          e.preventDefault();
          seekGlobal(position + 1000 / 30);
          break;
        default:
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canControl, seekGlobal, seeker, segIndex, src, togglePlay, tuned.starts]);

  const applyVolume = (v: number) => {
    setVolume(v);
    setMuted(v === 0);
    if (videoRef.current) {
      videoRef.current.volume = v;
      videoRef.current.muted = v === 0;
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  /** Fullscreen the container so custom controls and the synchronized timeline remain visible. */
  const toggleFullscreen = () => {
    const box = stageRef.current;
    box?.focus();
    if (!box) return;
    if (document.fullscreenElement)
      void document
        .exitFullscreen()
        .catch(() => toast.error(t("replay.fullscreen.error")));
    else
      void box
        .requestFullscreen()
        .catch(() => toast.error(t("replay.fullscreen.error")));
  };

  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || pendingSeek.current || !tuned.segments.length) return;
    const g = tuned.starts[segIndex] + seeker.position(v) * 1000;
    setGlobalMs(g);
    emitPlayhead(g);
  };

  const onEnded = () => {
    if (segIndex + 1 < tuned.segments.length) {
      setSegIndex(segIndex + 1);
      pendingSeek.current = { sec: 0, play: true };
    } else {
      setPlaying(false);
    }
  };

  const applyPendingSeek = () => {
    const v = videoRef.current;
    const want = pendingSeek.current;
    if (!want || !v || !src || v.getAttribute("src") !== src) return;
    if (!seeker.seek(v, want.sec)) {
      v.preload = "auto";
      return;
    }
    pendingSeek.current = null;
    if (want.play) void v.play().catch(() => setPlaying(false));
  };

  const onLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v || !segment || !src || v.getAttribute("src") !== src) return;
    setLoadedUrl(src);
    setFailedUrl(undefined);
    // Changing src resets playback rate and volume; restore both for the next segment.
    v.playbackRate = rate;
    v.volume = volume;
    v.muted = muted;
    // WebKit on macOS stops at the metadata, and the stage would stay black until someone plays it.
    if (IS_MAC) v.preload = "auto";
    applyPendingSeek();
  };

  // The range previews every step; the session file is written once when the drag ends.
  const savedOffset = useRef(data.offsetMs);
  const previewOffset = (ms: number) =>
    setOffset(Math.max(-30_000, Math.min(30_000, ms)));
  const applyOffset = async (ms: number) => {
    const clamped = Math.max(-30_000, Math.min(30_000, ms));
    setOffset(clamped);
    if (clamped === savedOffset.current) return;
    savedOffset.current = clamped;
    // Report exports follow the offset this player uses, even if persisting it fails.
    onOffsetChange(clamped);
    try {
      await api.setSessionOffset(sessionId, clamped);
    } catch {
      // An offset persistence failure must not interrupt playback.
    }
  };

  const openRecordingFolder = async () => {
    try {
      await api.openRecordingFolder();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const addMarker = async () => {
    const epoch = epochAtGlobal(tuned, currentMs() ?? 0);
    if (epoch == null) return;
    const marker: SessionMarker = {
      t: Math.round(epoch),
      label: t("replay.marker.default"),
    };
    try {
      await api.addSessionMarker(sessionId, marker.t, marker.label);
      toast.success(t("replay.marker.added"));
      onMarkerAdded(marker);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const exportClip = async () => {
    if (clipFrom == null) {
      setClipFrom(currentMs() ?? 0);
      return;
    }
    const a = Math.min(clipFrom, currentMs() ?? 0);
    const b = Math.max(clipFrom, currentMs() ?? 0);
    if (b - a < 500) {
      setClipFrom(null);
      return;
    }
    const slices = slicesForGlobalRange(tuned, a, b);
    if (!slices.length) {
      setClipFrom(null);
      return;
    }
    setBusy(true);
    try {
      const out =
        slices.length === 1
          ? await api.exportClip(
              slices[0].path,
              slices[0].startMs,
              slices[0].endMs,
            )
          : await api.exportClipSlices(slices);
      if (out) toast.success(t("replay.clip.saved"));
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
      setClipFrom(null);
    }
  };

  const removeRecordings = async () => {
    if (!deleteStep.confirm()) return;
    setBusy(true);
    try {
      await api.deleteSessionRecordings(sessionId);
      toast.info(t("replay.delete.done"));
      setFailedDeletion(null);
      onRecordingsDeleted();
    } catch (e) {
      setFailedDeletion(sessionId);
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  if (!tuned.segments.length) return null;

  const onScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const trackPadding = 16;
    const trackWidth = Math.max(1, rect.width - trackPadding * 2);
    const k = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left - trackPadding) / trackWidth),
    );
    seekGlobal(k * tuned.totalMs);
  };

  const onScrubHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = performance.now();
    if (now - lastHover.current < 80) return;
    lastHover.current = now;
    const rect = e.currentTarget.getBoundingClientRect();
    const trackPadding = 16;
    const trackWidth = Math.max(1, rect.width - trackPadding * 2);
    const k = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left - trackPadding) / trackWidth),
    );
    const g = k * tuned.totalMs;
    setHoverMs(g);
    const p = pointAtGlobal(tuned, g);
    if (
      !playing &&
      source.diagnostic?.firstFrameMs != null &&
      p?.index === segIndex &&
      src
    ) {
      previewSeek.current = p.localSec;
      setPreviewSource(src);
      const v = previewRef.current;
      if (
        v &&
        v.readyState >= 1 &&
        !v.seeking &&
        now - lastPreviewSeek.current >= 200
      ) {
        lastPreviewSeek.current = now;
        seekPreview(v);
      }
    }
  };

  const previewAtHover = hoverMs == null ? null : pointAtGlobal(tuned, hoverMs);

  return (
    <>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-ink-faint">
        <Play className="size-4" /> {t("replay.title")}
      </h3>
      <div className="mb-4 overflow-hidden">
        <div
          className={cn(
            "grid min-h-0 gap-px bg-border-soft",
            initialChatPage.total > 0 && "xl:grid-cols-[minmax(0,1fr)_20rem]",
          )}
        >
          <div
            ref={stageRef}
            onClickCapture={(e) => {
              if (
                e.detail > 0 &&
                (e.target as Element).closest("button:not([aria-haspopup])")
              )
                stageRef.current?.focus({ preventScroll: true });
            }}
            tabIndex={-1}
            className="min-w-0 bg-panel outline-none [&:fullscreen]:overflow-y-auto [&:fullscreen]:p-4 [&:fullscreen_video]:max-h-[calc(100dvh-15rem)]"
          >
            <div className="bg-night">
              {mediaState === "unsupported" ? (
                <div className="flex flex-col items-center gap-3 pb-3">
                  <Note tone="bad">
                    {segmentEnhancedCodec
                      ? t("replay.warn.enhancedCodec", {
                          codec: segmentEnhancedCodec,
                        })
                      : t("replay.warn.codec")}
                  </Note>
                  <Button
                    size="sm"
                    variant="subtle"
                    className="bg-ink/15 hover:bg-ink/25"
                    onClick={openRecordingFolder}
                  >
                    <FolderOpen className="size-4" />
                    {t("replay.folder")}
                  </Button>
                </div>
              ) : (
                <div className="relative flex min-h-48 items-center justify-center overflow-hidden bg-black xl:min-h-72">
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <video
                    ref={videoRef}
                    src={src}
                    tabIndex={0}
                    aria-label={t("replay.stage.aria")}
                    className="aspect-video max-h-[58vh] w-full object-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brass"
                    onTimeUpdate={onTimeUpdate}
                    onEnded={onEnded}
                    onLoadedMetadata={onLoadedMetadata}
                    onLoadedData={applyPendingSeek}
                    onCanPlay={applyPendingSeek}
                    onSeeked={(e) => seeker.settled(e.currentTarget)}
                    onError={() => {
                      if (src && videoRef.current?.getAttribute("src") === src)
                        setFailedUrl(src);
                    }}
                    onPlay={() => {
                      setPlaying(true);
                      setHoverMs(null);
                    }}
                    onPause={() => setPlaying(false)}
                    onClick={() => {
                      stageRef.current?.focus();
                      togglePlay();
                    }}
                    preload="metadata"
                  />
                  {mediaState !== "ready" && (
                    <div
                      className="absolute inset-0 grid min-h-40 place-items-center bg-night/85 text-sm font-semibold text-ink-muted"
                      role="status"
                    >
                      <div className="max-w-md px-6 py-8 text-center">
                        <p className="flex items-center justify-center gap-2">
                          {(mediaState === "loading" ||
                            mediaState === "preparing") && (
                            <LoaderCircle
                              className="size-4 shrink-0 animate-spin text-brass"
                              aria-hidden
                            />
                          )}
                          {t(
                            mediaState === "missing"
                              ? "replay.missing"
                              : mediaState === "error"
                                ? "replay.mediaError"
                                : mediaState === "preparing"
                                  ? "replay.prepare.running"
                                  : source.slow
                                    ? "replay.slow"
                                    : "replay.loading",
                          )}
                        </p>
                        {(source.slow || mediaState === "error") && (
                          <p className="mt-2 text-xs font-normal">
                            {t("replay.slowHint")}
                          </p>
                        )}
                        {(source.slow ||
                          mediaState === "error" ||
                          mediaState === "missing") &&
                          mediaState !== "preparing" && (
                            <Button
                              size="sm"
                              variant="subtle"
                              className="mt-4 bg-ink/15 hover:bg-ink/25"
                              onClick={() => renewRecording(false)}
                            >
                              {t("replay.retry")}
                            </Button>
                          )}
                      </div>
                    </div>
                  )}
                  {src && previewSource === src && canControl && (
                    <div
                      className={cn(
                        "pointer-events-none absolute right-2 bottom-2 w-40 overflow-hidden rounded border-2 border-border bg-black",
                        (playing || previewAtHover?.index !== segIndex) &&
                          "hidden",
                      )}
                    >
                      <video
                        ref={bindPreview}
                        src={src}
                        muted
                        preload="metadata"
                        className="w-full"
                        onLoadedMetadata={(e) => seekPreview(e.currentTarget)}
                        onSeeked={(e) => seekPreview(e.currentTarget)}
                      />
                      {hoverMs != null && (
                        <p className="px-2 py-1 text-center text-xs tabular-nums text-white">
                          {clock(hoverMs)}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <ReplayScrubBar
                source={position}
                tuned={tuned}
                ticks={ticks}
                clipFrom={clipFrom}
                canControl={canControl}
                seekGlobal={seekGlobal}
                onScrub={onScrub}
                onScrubHover={onScrubHover}
                onLeave={() => setHoverMs(null)}
              />
            </div>

            <ReplayPreparationNotice
              status={source.status}
              onPrepare={() => renewRecording(true)}
              onRetry={() => renewRecording(false)}
            />

            <ReplayLoadingDetails diagnostic={source.diagnostic} />

            {source.slow && canControl && (
              <p
                className="bg-surface px-4 py-2 text-xs text-ink-muted"
                role="status"
              >
                {t("replay.slowHint")}
              </p>
            )}

            <div className="flex min-h-14 flex-wrap items-center gap-1.5 border-t border-border-soft bg-surface px-3 py-2 sm:px-4">
              <Button
                size="sm"
                variant="ghost"
                className="size-10 px-0"
                disabled={!canControl}
                onClick={() => seekGlobal((currentMs() ?? 0) - 10_000)}
                title={t("replay.back10")}
                aria-label={t("replay.back10")}
              >
                <SkipBack className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="size-11 rounded-md px-0"
                disabled={!canControl}
                onClick={togglePlay}
                aria-label={t(playing ? "replay.pause" : "replay.play")}
                title={t(playing ? "replay.pause" : "replay.play")}
              >
                {playing ? (
                  <Pause className="size-4" />
                ) : (
                  <Play className="size-4" />
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="size-10 px-0"
                disabled={!canControl}
                onClick={() => seekGlobal((currentMs() ?? 0) + 10_000)}
                title={t("replay.fwd10")}
                aria-label={t("replay.fwd10")}
              >
                <SkipForward className="size-4" />
              </Button>
              <span className="ml-1 font-mono text-xs tabular-nums text-ink sm:text-sm">
                <ReplayTimecode source={position} total={tuned.totalMs} />
              </span>
              <Select
                value={String(rate)}
                options={rateOptions}
                size="sm"
                disabled={!canControl}
                onChange={(value) => {
                  const nextRate = Number(value);
                  setRate(nextRate);
                  if (videoRef.current) {
                    videoRef.current.playbackRate = nextRate;
                  }
                }}
                className="w-[4.75rem] shrink-0"
                aria-label={t("replay.rate.aria")}
              />
              <button
                onClick={toggleMute}
                disabled={!canControl}
                className="grid size-10 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface-2 hover:text-brass disabled:pointer-events-none disabled:opacity-40"
                title={t(muted ? "replay.unmute" : "replay.mute")}
                aria-label={t(muted ? "replay.unmute" : "replay.mute")}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="size-4" />
                ) : (
                  <Volume2 className="size-4" />
                )}
              </button>
              <Slider
                showValue={false}
                formatValue={(value) => Math.round(value * 100) + "%"}
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                disabled={!canControl}
                onChange={applyVolume}
                onPreview={(v) => {
                  if (v != null) applyVolume(v);
                }}
                className="hidden w-20 sm:flex"
                aria-label={t("replay.volume")}
              />
              <button
                onClick={toggleFullscreen}
                disabled={!canControl}
                className="grid size-10 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface-2 hover:text-brass disabled:pointer-events-none disabled:opacity-40"
                title={t(
                  fullscreen ? "replay.fullscreen.exit" : "replay.fullscreen",
                )}
                aria-label={t(
                  fullscreen ? "replay.fullscreen.exit" : "replay.fullscreen",
                )}
              >
                {fullscreen ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )}
              </button>
            </div>

            <div className="flex min-h-12 flex-wrap items-center gap-1.5 border-t border-border-soft bg-surface-2 px-3 py-2 sm:px-4">
              <Button
                size="sm"
                variant="subtle"
                disabled={!canControl}
                onClick={() => void addMarker()}
                title={t("replay.marker.cta")}
                aria-label={t("replay.marker.cta")}
              >
                <Flag className="size-4" />
                <span className="hidden sm:inline">
                  {t("replay.marker.action")}
                </span>
              </Button>
              <Button
                size="sm"
                variant={clipFrom == null ? "ghost" : "primary"}
                disabled={busy || !canControl}
                onClick={() => void exportClip()}
                title={t("replay.clip.cta")}
                aria-label={t("replay.clip.cta")}
              >
                <Scissors className="size-4" />
                <span className="hidden sm:inline">
                  {clipFrom == null
                    ? t("replay.clip.action")
                    : t("replay.clip.pending")}
                </span>
              </Button>
              {clipFrom != null && (
                <button
                  onClick={() => setClipFrom(null)}
                  className="min-h-8 text-xs font-semibold text-ink-faint hover:text-brass"
                >
                  {t("replay.clip.cancel")}
                </button>
              )}
              <span className="flex-1" />
              <Button
                size="sm"
                variant="ghost"
                onClick={openRecordingFolder}
                title={t("replay.folder")}
                aria-label={t("replay.folder")}
              >
                <FolderOpen className="size-4" />
              </Button>
              <Button
                size="sm"
                variant={deleteStep.armed ? "danger" : "ghost"}
                disabled={busy}
                onClick={() => void removeRecordings()}
                title={t(
                  retryDeletion ? "replay.delete.retry" : "replay.delete.cta",
                )}
                aria-label={t(
                  retryDeletion ? "replay.delete.retry" : "replay.delete.cta",
                )}
              >
                <Trash2 className="size-4" />
                {retryDeletion && !deleteStep.armed && (
                  <span className="text-xs">{t("replay.delete.retry")}</span>
                )}
                {deleteStep.armed && (
                  <span className="text-[11px]">
                    {t("replay.delete.confirm")}
                  </span>
                )}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 border-t border-border-soft bg-surface px-4 py-2 text-[11px] text-ink-faint">
              <span>{t("replay.shortcuts")}</span>
              {!showOffset && !hasEstimatedAnchor(tuned) && offset === 0 && (
                <button
                  onClick={() => setShowOffset(true)}
                  className="min-h-8 font-semibold hover:text-brass"
                >
                  {t("replay.offset.open")}
                </button>
              )}
            </div>

            <div
              className={cn(
                "items-center gap-2 bg-surface px-4 pb-3 text-xs text-ink-faint",
                showOffset || hasEstimatedAnchor(tuned) || offset !== 0
                  ? "flex"
                  : "hidden",
              )}
            >
              <span className="font-semibold">{t("replay.offset.label")}</span>
              <Slider
                showValue={false}
                formatValue={(value) => fmt.dec(value / 1000, 1) + "s"}
                min={-30000}
                max={30000}
                step={100}
                value={offset}
                onPreview={(v) => {
                  if (v != null) previewOffset(v);
                }}
                onChange={(v) => void applyOffset(v)}
                className="flex-1"
                aria-label={t("replay.offset.label")}
              />
              <span className="w-16 text-right font-mono">
                {offset > 0 ? "+" : ""}
                {fmt.dec(offset / 1000, 1)}s
              </span>
              {offset !== 0 && (
                <button
                  onClick={() => void applyOffset(0)}
                  className="min-h-8 font-semibold text-brass hover:underline"
                >
                  {t("replay.offset.reset")}
                </button>
              )}
            </div>

            <div className="pb-2 empty:hidden">
              {hasEstimatedAnchor(tuned) && (
                <Note tone="warn">{t("replay.warn.estimated")}</Note>
              )}
              {hasUnplayableCodec(tuned) && !codecUnsupported && (
                <Note tone="bad">
                  {sessionEnhancedCodec
                    ? t("replay.warn.enhancedCodec", {
                        codec: sessionEnhancedCodec,
                      })
                    : t("replay.warn.codec")}
                </Note>
              )}
              {truncated && (
                <Note tone="warn">{t("replay.warn.truncated")}</Note>
              )}
              {tuned.segments.length > 1 && (
                <Note tone="warn">
                  {t("replay.warn.segments", { n: tuned.segments.length })}
                </Note>
              )}
            </div>
          </div>

          {initialChatPage.total > 0 && (
            <SyncedChat
              source={position}
              tuned={tuned}
              initial={initialChatPage}
              readChatPage={readChatPage}
            />
          )}
        </div>
      </div>
    </>
  );
}

/** Format video positions as H:MM:SS rather than localized prose durations. */
function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function Note({
  tone,
  children,
}: {
  tone: "warn" | "bad";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "mx-4 mt-2 flex items-start gap-1.5 rounded px-2 py-1 text-[11px] font-semibold",
        tone === "warn" ? "bg-warn/15 text-warn" : "bg-bad/15 text-bad",
      )}
    >
      <AlertTriangle className="mt-px size-3.5 shrink-0" />
      {children}
    </p>
  );
}

type ReplayClock = ReturnType<typeof createPlaybackClock>;
function usePosition(source: ReplayClock) {
  return (
    useSyncExternalStore(
      source.subscribe,
      source.getSnapshot,
      source.getSnapshot,
    ) ?? 0
  );
}
function ReplayTimecode({
  source,
  total,
}: {
  source: ReplayClock;
  total: number;
}) {
  return (
    <>
      {clock(usePosition(source))} / {clock(total)}
    </>
  );
}

function ReplayScrubBar({
  source,
  tuned,
  ticks,
  clipFrom,
  canControl,
  seekGlobal,
  onScrub,
  onScrubHover,
  onLeave,
}: {
  source: ReplayClock;
  tuned: ReplayIndex;
  ticks: ReplayTick[];
  clipFrom: number | null;
  canControl: boolean;
  seekGlobal: (next: number) => void;
  onScrub: React.MouseEventHandler<HTMLDivElement>;
  onScrubHover: React.MouseEventHandler<HTMLDivElement>;
  onLeave: () => void;
}) {
  const { t } = useI18n();
  const globalMs = usePosition(source);
  const pct = tuned.totalMs > 0 ? (globalMs / tuned.totalMs) * 100 : 0;
  const positions = useMemo(
    () =>
      ticks.map((k) => {
        const g = globalAtEpoch(tuned, k.t);
        return {
          k,
          x: g == null || !tuned.totalMs ? null : (g / tuned.totalMs) * 100,
        };
      }),
    [ticks, tuned],
  );
  return (
    <div
      className={cn(
        "group relative h-10 px-4",
        canControl ? "cursor-pointer" : "cursor-not-allowed opacity-50",
      )}
      onClick={canControl ? onScrub : undefined}
      onMouseMove={canControl ? onScrubHover : undefined}
      onMouseLeave={onLeave}
      onKeyDown={(e) => {
        if (!canControl) return;
        const step = e.shiftKey ? 60_000 : 10_000;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          seekGlobal((source.getSnapshot() ?? 0) - step);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          seekGlobal((source.getSnapshot() ?? 0) + step);
        } else if (e.key === "Home") {
          e.preventDefault();
          seekGlobal(0);
        } else if (e.key === "End") {
          e.preventDefault();
          seekGlobal(tuned.totalMs);
        }
      }}
      role="slider"
      tabIndex={0}
      aria-valuemin={0}
      aria-valuemax={Math.round(tuned.totalMs / 1000)}
      aria-valuenow={Math.round(globalMs / 1000)}
      aria-valuetext={`${clock(globalMs)} / ${clock(tuned.totalMs)}`}
      aria-disabled={!canControl}
      aria-label={t("replay.scrub.aria")}
    >
      <div className="absolute top-[17px] right-4 left-4 h-1.5 rounded bg-surface-3" />
      <div
        className="absolute top-[17px] left-4 h-1.5 rounded bg-brass"
        style={{ width: `calc((100% - 2rem) * ${pct / 100})` }}
      />
      {positions.map(({ k, x }, i) => {
        return x == null ? null : (
          <span
            key={i}
            title={k.label}
            className="absolute top-3 h-4 w-0.5 rounded-full"
            style={{
              left: `calc(1rem + (100% - 2rem) * ${x / 100})`,
              background: k.color,
            }}
          />
        );
      })}
      {clipFrom != null && tuned.totalMs > 0 && (
        <>
          <span className="pointer-events-none absolute right-4 top-0 z-10 rounded bg-surface px-1 font-mono text-[11px] text-ok">
            {clock(Math.abs(globalMs - clipFrom))}
          </span>
          <span
            className="absolute top-3 h-4 bg-ok/30"
            style={{
              left:
                "calc(1rem + (100% - 2rem) * " +
                Math.min(clipFrom, globalMs) / tuned.totalMs +
                ")",
              width:
                "calc((100% - 2rem) * " +
                Math.abs(clipFrom - globalMs) / tuned.totalMs +
                ")",
            }}
          />{" "}
          <span
            className="absolute top-2.5 h-5 w-0.5 bg-ok"
            style={{
              left: `calc(1rem + (100% - 2rem) * ${clipFrom / tuned.totalMs})`,
            }}
          />
        </>
      )}
      <span
        className="absolute top-[13px] size-4 -translate-x-1/2 rounded-full border-2 border-brass bg-night"
        style={{
          left: `calc(1rem + (100% - 2rem) * ${pct / 100})`,
        }}
      />
    </div>
  );
}

function SyncedChat({
  source,
  tuned,
  initial,
  readChatPage,
}: {
  source: ReplayClock;
  tuned: ReplayIndex;
  initial: ChatPage;
  readChatPage?: (epoch: number) => Promise<ChatPage>;
}) {
  const globalMs = usePosition(source);
  const cursorEpoch = epochAtGlobal(tuned, globalMs);
  const [showDeleted, setShowDeleted] = useState(false);
  const onToggleDeleted = useCallback(() => setShowDeleted((v) => !v), []);
  const { t } = useI18n();
  const [page, setPage] = useState(initial);
  const [failed, setFailed] = useState(false);
  const { messages: chat, gaps } = page;
  const latest = useRef<number | null>(null);
  const pending = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    latest.current = cursorEpoch;
    if (
      failed ||
      pending.current ||
      cursorEpoch == null ||
      !readChatPage ||
      chatPageContains(page, cursorEpoch)
    )
      return;
    pending.current = true;
    void (async () => {
      let target = cursorEpoch;
      while (active.current) {
        const next = await readChatPage(target);
        if (!active.current) return;
        const queued = latest.current;
        if (
          queued == null ||
          queued === target ||
          chatPageContains(next, queued)
        ) {
          setPage(next);
          return;
        }
        target = queued;
      }
    })()
      .catch(() => {
        if (active.current) setFailed(true);
      })
      .finally(() => {
        pending.current = false;
      });
  }, [cursorEpoch, readChatPage, page, failed]);
  const chatCursor =
    cursorEpoch == null ? 0 : upperBoundChat(chat, cursorEpoch);
  const visibleChat = useMemo(() => {
    if (chatCursor === 0 || !chat.length) return [];
    // Binary search plus a bounded tail avoids scanning or rendering the entire chat on every timeupdate.
    const tail = chat.slice(Math.max(0, chatCursor - 300), chatCursor);
    return (showDeleted ? tail : tail.filter((m) => !m.deleted)).slice(-120);
  }, [chat, chatCursor, showDeleted]);

  const gapBefore = useMemo(() => {
    if (cursorEpoch == null) return null;
    return gaps.find((g) => Math.abs(g.t - cursorEpoch) < 15_000) ?? null;
  }, [gaps, cursorEpoch]);
  if (failed && cursorEpoch != null && !chatPageContains(page, cursorEpoch))
    return (
      <div className="p-3" role="status">
        <p>{t("replay.chat.failed")}</p>
        <Button size="sm" onClick={() => setFailed(false)}>
          {t("replay.chat.retry")}
        </Button>
      </div>
    );
  return (
    <ReplayChatPanel
      messages={visibleChat}
      gap={gapBefore}
      showDeleted={showDeleted}
      onToggleDeleted={onToggleDeleted}
    />
  );
}
