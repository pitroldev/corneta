import { useCallback, useEffect, useRef, useState } from "react";
import loop from "./wake.mp4?inline";

export function useKeepAwake(enabled: boolean, allowVideo: boolean) {
  const [status, setStatus] = useState<
    "off" | "active" | "video" | "unavailable"
  >("off");
  useEffect(() => {
    if (!enabled) {
      setStatus("off");
      return;
    }
    let generation = 0;
    let lock: WakeLockSentinel | undefined;
    let video: HTMLVideoElement | undefined;
    const stop = () => {
      ++generation;
      void lock?.release().catch(() => undefined);
      lock = undefined;
      if (video) {
        video.pause();
        video.remove();
        video = undefined;
      }
    };
    const request = async () => {
      stop();
      if (document.hidden) return;
      const requestId = generation;
      if (navigator.wakeLock) {
        try {
          const sentinel = await navigator.wakeLock.request("screen");
          if (requestId !== generation) {
            void sentinel.release().catch(() => undefined);
            return;
          }
          lock = sentinel;
          sentinel.addEventListener(
            "release",
            () => {
              if (requestId === generation) setStatus("unavailable");
            },
            { once: true },
          );
          setStatus("active");
          return;
        } catch {
          /* Insecure LAN origins may disallow the Wake Lock API. */
        }
      }
      if (requestId !== generation) return;
      if (allowVideo) {
        video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        video.setAttribute("aria-hidden", "true");
        video.style.cssText =
          "position:fixed;width:1px;height:1px;opacity:.01;pointer-events:none";
        video.src = loop;
        document.body.appendChild(video);
        try {
          await video.play();
          if (requestId === generation) setStatus("video");
          return;
        } catch {
          if (requestId !== generation) return;
          stop();
        }
      }
      setStatus("unavailable");
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", request);
    };
  }, [enabled, allowVideo]);
  return status;
}

export function useAlarm(enabled: boolean) {
  const audio = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!enabled || !window.AudioContext) return;
    const unlock = () => {
      const ctx = (audio.current ??= new AudioContext());
      if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
    };
    document.addEventListener("pointerup", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerup", unlock);
      document.removeEventListener("keydown", unlock);
      void audio.current?.close().catch(() => undefined);
      audio.current = null;
    };
  }, [enabled]);
  return useCallback(() => {
    const ctx = audio.current;
    if (ctx?.state !== "running") return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      at = ctx.currentTime;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.06, at + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    osc.frequency.value = 660;
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.36);
  }, []);
}
