import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useId,
  useContext,
  createContext,
  useLayoutEffect,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useT } from "../lib/i18n";
import { chatProvider } from "../platforms";
import { preset } from "./model";

function look(platform: string): {
  name: string;
  color: string;
  icon?: string;
} {
  const destination = preset(platform);
  if (destination) return destination;
  const chat = chatProvider(platform);
  return chat ?? { name: platform, color: "var(--ink-faint)" };
}

export function PlatformGlyph({
  platform,
  size = 16,
}: {
  platform: string;
  size?: number;
}) {
  const p = look(platform);
  if (!p.icon)
    return (
      <span
        aria-hidden
        className="pg pg-dot"
        style={{ width: size * 0.62, height: size * 0.62, background: p.color }}
      />
    );
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden
      className="pg"
      style={{ color: p.color }}
    >
      <path d={p.icon} fill="currentColor" />
    </svg>
  );
}

export function platformLabel(platform: string): string {
  return look(platform).name;
}

export type ToastKind = "ok" | "info" | "bad";
export interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
  undo?: () => void;
}

export function useToasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const push = useCallback(
    (kind: ToastKind, text: string, undo?: () => void) => {
      const id = ++seq.current;
      setItems([{ id, kind, text, undo }]);
      setTimeout(
        () => setItems((list) => list.filter((t) => t.id !== id)),
        undo ? 6500 : kind === "bad" ? 5200 : 3400,
      );
    },
    [],
  );
  const dismiss = useCallback(
    (id: number) => setItems((list) => list.filter((t) => t.id !== id)),
    [],
  );
  return { items, push, dismiss };
}

export function Toasts({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  const t = useT();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((item) => {
        const Icon =
          item.kind === "bad"
            ? TriangleAlert
            : item.kind === "info"
              ? Info
              : CircleCheck;
        return (
          <div key={item.id} className={`toast ${item.kind}`}>
            <Icon className="ic" aria-hidden />
            <p>{item.text}</p>
            {item.undo && (
              <button
                type="button"
                className="btn btn-subtle btn-sm"
                onClick={() => {
                  onDismiss(item.id);
                  item.undo?.();
                }}
              >
                {t("deck.undo")}
              </button>
            )}
            <button
              className="close"
              onClick={() => onDismiss(item.id)}
              aria-label={t("deck.toast.close")}
            >
              <X className="ic" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}

let haptics = true;

export function setHaptics(on: boolean) {
  haptics = on;
}

export function buzz(ms = 15) {
  if (haptics && typeof navigator !== "undefined" && "vibrate" in navigator)
    navigator.vibrate(ms);
}

/** Interface size for the whole page; the root box shrinks by the same factor it grows. */
export function applyUiScale(scale: number) {
  document.documentElement.style.setProperty("--ui-scale", String(scale));
}

const THEME_COLOR: Record<string, string> = {
  dark: "#100b07",
  light: "#f3ead7",
  contrast: "#000000",
};

/** Theme for the page and the browser bar around it. */
export function applyTheme(theme: string) {
  const root = document.documentElement;
  if (theme === "dark") delete root.dataset.theme;
  else root.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", THEME_COLOR[theme] ?? THEME_COLOR.dark!);
  document
    .querySelector('meta[name="color-scheme"]')
    ?.setAttribute("content", theme === "light" ? "light" : "dark");
}

export const HoldMode = createContext({ twoTaps: false, guardKeys: true });
export function useHold<T extends HTMLElement>(
  ms: number,
  onDone: () => void,
  onTooShort: () => void,
  disabled = false,
) {
  const t = useT();
  const { twoTaps } = useContext(HoldMode);
  const [confirming, setConfirming] = useState<string>();
  const ref = useRef<T>(null) as RefObject<T | null>;
  const [holding, setHolding] = useState(false);
  const state = useRef<{ t0: number; raf: number } | null>(null);
  const done = useRef(onDone);
  const short = useRef(onTooShort);
  done.current = onDone;
  short.current = onTooShort;

  const cancel = useCallback((explain: boolean) => {
    const s = state.current;
    if (!s) return;
    cancelAnimationFrame(s.raf);
    state.current = null;
    ref.current?.style.setProperty("--p", "0");
    setHolding(false);
    if (explain && performance.now() - s.t0 < 450) short.current();
  }, []);

  const start = useCallback(() => {
    if (disabled || state.current) return;
    const t0 = performance.now();
    state.current = { t0, raf: 0 };
    setHolding(true);
    buzz(10);
    const step = (now: number) => {
      if (!state.current) return;
      const p = Math.min(1, (now - t0) / ms);
      ref.current?.style.setProperty("--p", String(p));
      if (p >= 1) {
        state.current = null;
        setHolding(false);
        ref.current?.style.setProperty("--p", "0");
        buzz(30);
        done.current();
        return;
      }
      state.current.raf = requestAnimationFrame(step);
    };
    state.current.raf = requestAnimationFrame(step);
  }, [disabled, ms]);

  useEffect(() => {
    const reset = () => {
      cancel(false);
      setConfirming(undefined);
    };
    if (disabled) reset();
    document.addEventListener("visibilitychange", reset);
    return () => {
      document.removeEventListener("visibilitychange", reset);
      cancel(false);
    };
  }, [disabled, cancel]);
  const activate = (e: ReactMouseEvent) => {
    if (disabled || (!twoTaps && e.detail !== 0)) return;
    setConfirming(
      e.currentTarget.querySelector("b")?.textContent ??
        e.currentTarget.textContent ??
        "",
    );
  };
  const confirmation = confirming !== undefined && !disabled && (
    <Sheet title={confirming} onClose={() => setConfirming(undefined)}>
      <div className="confirm-actions">
        <button
          type="button"
          className="btn btn-subtle"
          onClick={() => setConfirming(undefined)}
        >
          {t("deck.confirm.cancel")}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setConfirming(undefined);
            buzz(30);
            done.current();
          }}
        >
          {t("deck.confirm.go")}
        </button>
      </div>
    </Sheet>
  );

  const handlers = {
    style: { touchAction: "none" },
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0 || !e.isPrimary || disabled || twoTaps) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      start();
    },
    onPointerUp: () => cancel(true),
    onLostPointerCapture: () => cancel(false),
    onPointerCancel: () => cancel(false),
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
  };
  return { ref, holding, handlers, confirmation, activate };
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const start = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const dialog = ref.current!;
    const backdrop = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (
        event.clientY < b.top ||
        event.clientY > b.bottom ||
        event.clientX < b.left ||
        event.clientX > b.right
      )
        onClose();
    };
    dialog.addEventListener("click", backdrop);
    return () => dialog.removeEventListener("click", backdrop);
  }, [onClose]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        className="sheet-head"
        onPointerDown={(e) => {
          if (
            !e.isPrimary ||
            e.button !== 0 ||
            (e.target as Element).closest("button")
          )
            return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = e.clientY;
        }}
        onPointerCancel={() => {
          start.current = undefined;
        }}
        onPointerUp={(e) => {
          if (start.current !== undefined && e.clientY - start.current > 65)
            onClose();
          start.current = undefined;
        }}
      >
        <div className="grabber" />
        <h3 id={titleId}>{title}</h3>
        <button
          type="button"
          className="close"
          aria-label={t("deck.toast.close")}
          onClick={onClose}
        >
          <X className="ic" aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Copy without the Clipboard API, which plain-http pages on the network do not get. */
export function copyText(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}
