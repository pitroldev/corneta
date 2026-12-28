import { useCallback, useEffect, useRef, useState } from "react";
import { api, type OverlayInfo } from "../../lib/api";
import { isOn, withSwitch } from "../../lib/overlayParts";
import { useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import type { AppSettings } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import type { Surface } from "../../overlay/look";

const POLL_MS = 2000;
/** OBS tries to get back to a page it lost every few moments. */
const SETTLE_MS = 3000;
/** A page OBS was just given takes a while to say so. */
const ARRIVE_MS = 6000;

export interface OverlayPages {
  /** Null while no overlay is on, and until the pages open. */
  info: OverlayInfo | null;
  /** They are opening or closing. */
  busy: boolean;
  /** They just opened, and OBS may still be coming back to them. */
  settling: boolean;
  /** Why they did not open, and the way to try again. */
  failed: { why: string; retry: () => void } | null;
  /** Whether OBS has an overlay, open or waiting for OBS to start again. */
  inObs: (surface: Surface) => boolean;
  /** Turns an overlay on or off, and the pages with the first and the last of them. */
  turn: (surface: Surface, on: boolean) => Promise<OverlayInfo | null>;
  /** Counts on an overlay that OBS accepted until its page answers. */
  sent: (surface: Surface) => void;
}

/** The pages OBS reads the overlays from: whether they are open, and which ones OBS has. */
export function useOverlayPages(settings: AppSettings): OverlayPages {
  const setSettings = useStore((s) => s.setSettings);
  const enabled = settings.overlayEnabled;
  const [info, setInfo] = useState<OverlayInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [settling, setSettling] = useState(false);
  const [failed, setFailed] = useState<OverlayPages["failed"]>(null);
  const [onTheWay, setOnTheWay] = useState<readonly Surface[]>([]);
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);

  /** Opening and closing at the same time would fight over the port. */
  const inTurn = useCallback(async <T>(step: () => Promise<T>): Promise<T> => {
    waiting.current++;
    setBusy(true);
    const mine = last.current.then(step);
    last.current = mine.catch(() => undefined);
    try {
      return await mine;
    } finally {
      if (!--waiting.current) setBusy(false);
    }
  }, []);

  const publish = useCallback((next: OverlayInfo | null) => {
    setInfo((now) =>
      JSON.stringify(now) === JSON.stringify(next) ? now : next,
    );
  }, []);
  const open = useCallback(async () => {
    setFailed(null);
    const next = await inTurn(() => api.overlayStart());
    publish(next);
    setSettling(true);
    return next;
  }, [inTurn, publish]);

  useEffect(() => {
    if (!settling) return;
    const done = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(done);
  }, [settling]);
  useEffect(() => {
    if (!onTheWay.length) return;
    const done = setTimeout(() => setOnTheWay([]), ARRIVE_MS);
    return () => clearTimeout(done);
  }, [onTheWay]);

  useEffect(() => {
    if (!enabled) return;
    let gone = false;
    let gaveUp = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const look = async () => {
      const now = await api.overlayStatus().catch(() => null);
      if (gone || waiting.current) return;
      if (now) {
        publish(now);
        setFailed(null);
        return;
      }
      publish(null);
      // They open with Corneta, so by now something kept them from it.
      if (gaveUp) return;
      await open().catch((error: unknown) => {
        gaveUp = true;
        if (!gone) setFailed({ why: errMsg(error), retry: watch });
      });
    };
    const watch = () => {
      gaveUp = false;
      clearInterval(timer);
      if (document.hidden) return;
      void look();
      timer = setInterval(() => void look(), POLL_MS);
    };
    watch();
    document.addEventListener("visibilitychange", watch);
    window.addEventListener("focus", watch);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", watch);
      window.removeEventListener("focus", watch);
    };
  }, [enabled, open, publish]);

  const turn = async (surface: Surface, on: boolean) => {
    if (isOn(settings, surface) === on) return info;
    const { overlayEnabled, overlayOff } = settings;
    const next = withSwitch(settings, surface, on);
    setSettings(next);
    if (next.overlayEnabled === overlayEnabled) return info;
    try {
      if (on) return await open();
      await inTurn(() => api.overlayStop());
      publish(null);
    } catch (error) {
      setSettings({ overlayEnabled, overlayOff });
      if (on)
        setFailed({
          why: errMsg(error),
          retry: () => void turn(surface, true),
        });
      else toast.error(errMsg(error));
    }
    return null;
  };

  return {
    info: enabled ? info : null,
    busy,
    settling,
    failed,
    inObs: (surface) =>
      enabled &&
      [info?.inObs, info?.asleep, onTheWay].some((some) =>
        some?.includes(surface),
      ),
    turn,
    sent: (surface) => setOnTheWay((some) => [...some, surface]),
  };
}
