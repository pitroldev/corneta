import { useStore } from "../../lib/store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { encode } from "uqr";
import { api } from "../../lib/api";
import type { DeckPairTicket, DeckStatus } from "../../lib/types";
import { errMsg } from "../../lib/utils";

/** Square modules with a quiet zone, drawn as one path so the code stays crisp at any size. */
export function QrSvg({ text, label }: { text: string; label: string }) {
  const path = useMemo(() => {
    const { data, size } = encode(text, { border: 0 });
    let d = "";
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (data[y]![x]) d += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { d, box: size + 4 };
  }, [text]);
  return (
    <svg
      viewBox={`0 0 ${path.box} ${path.box}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="block size-full"
    >
      <rect width={path.box} height={path.box} fill="#fff" />
      <path d={path.d} fill="#100b07" />
    </svg>
  );
}

export function useDeckStatus() {
  const enabled = useStore((s) => s.config?.settings.deckEnabled);
  const [status, setStatus] = useState<DeckStatus | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void api.deckStatus().then((s) => {
      if (alive) setStatus(s);
    });
    const unbind = api.subscribeDeck({ status: setStatus });
    return () => {
      alive = false;
      unbind();
    };
  }, [enabled]);
  return enabled ? status : null;
}

/** A pairing QR that counts down; `active` waits for the server to have an address first. */
export function usePairTicket(active: boolean) {
  const [ticket, setTicket] = useState<DeckPairTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(0);

  const deadline = useRef(0);
  const generation = useRef(0);
  const issue = useCallback(() => {
    const id = ++generation.current;
    setTicket(null);
    setError(null);
    api.deckPairStart().then(
      (next) => {
        if (id !== generation.current) return;
        deadline.current = Date.now() + next.expiresInMs;
        setTicket(next);
        setLeft(Math.ceil(next.expiresInMs / 1000));
      },
      (e: unknown) => {
        if (id === generation.current) setError(errMsg(e));
      },
    );
  }, []);

  const invalidate = useCallback(() => {
    generation.current += 1;
  }, []);
  useEffect(() => {
    if (active) issue();
    else setTicket(null);
    return invalidate;
  }, [active, issue, invalidate]);
  useEffect(() => {
    if (!ticket) return;
    const tick = () => {
      const left = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000),
      );
      setLeft(left);
      if (!left) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ticket]);

  const expired = ticket !== null && left === 0;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return { ticket, error, left, clock, expired, issue };
}
