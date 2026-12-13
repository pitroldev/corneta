import { Check, Bell } from "lucide-react";
import {
  memo,
  useMemo,
  useState,
  useCallback,
  useRef,
  useLayoutEffect,
} from "react";
import { attention, useAttention } from "../lib/liveAttention";
import { cn } from "../lib/utils";
import { useI18n } from "../lib/i18n";
import { ALERT_KIND_META, alertDetail } from "../lib/alertText";
import { PlatformGlyph } from "./ui";
import { ChatFragments } from "./ChatFragments";
import type { Alert, PlatformId } from "../lib/types";

const ORIGIN: Record<string, string> = {
  streamlabs: "Streamlabs",
  streamelements: "StreamElements",
};

const ACCENT: Record<string, { bar: string }> = {
  brass: { bar: "border-brass" },
  tomato: { bar: "border-tomato" },
  info: { bar: "border-info" },
  ok: { bar: "border-ok" },
};

const AlertRow = memo(function AlertRow({
  a,
  fontSize,
  thanked,
  toggle,
}: {
  thanked: boolean;
  toggle: (id: string, value: boolean) => void;
  a: Alert;
  fontSize: number;
}) {
  const { t, tp } = useI18n();
  const meta = ALERT_KIND_META[a.kind];
  const accent = ACCENT[meta.accent] ?? ACCENT.brass;
  const d = alertDetail(a, { t, tp });
  return (
    <div
      data-alert-id={a.id}
      style={{ fontSize }}
      className={cn(
        "[content-visibility:auto] [contain-intrinsic-size:auto_64px] flex items-start gap-2 rounded-sm border-l-4 bg-surface-2 px-2.5 py-2",
        accent.bar,
      )}
    >
      <span className="leading-none" style={{ fontSize: "1.25em" }} aria-hidden>
        {meta.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {ORIGIN[a.platform] ? (
            <span className="shrink-0 rounded-sm bg-surface-3 px-1 text-[0.62em] font-bold uppercase tracking-wide text-ink-faint">
              {ORIGIN[a.platform]}
            </span>
          ) : (
            <PlatformGlyph id={a.platform as PlatformId} size={13} />
          )}
          <span className="truncate font-bold leading-tight">{a.user}</span>
          <button
            type="button"
            aria-pressed={thanked}
            onClick={() => toggle(a.id, !thanked)}
            className="ml-auto flex h-8 shrink-0 items-center gap-1 rounded-md bg-surface px-2 text-xs font-semibold text-ink-muted hover:text-ink aria-pressed:text-ok"
          >
            <Check className="size-3.5" />
            {t(thanked ? "chat.thankUndo" : "chat.thank")}
          </button>
        </div>
        <div className="text-ink-muted" style={{ fontSize: "0.85em" }}>
          {t(meta.verbKey)}
          {d && <span className="font-bold text-ink"> · {d}</span>}
          {/* Rewards, gifts, charities and upgrades name what was given. */}
          {a.title && a.kind !== "superchat" && (
            <span className="text-ink"> · {a.title}</span>
          )}
          {a.title && a.kind === "superchat" && a.image && (
            <span className="text-ink"> · {a.title}</span>
          )}
        </div>
        {a.image && (
          <img
            decoding="async"
            src={a.image}
            alt={a.title ?? ""}
            title={a.title}
            loading="lazy"
            className="mt-1 max-h-20 w-auto rounded-md"
          />
        )}
        {(a.fragments?.length || a.message) && (
          <div
            className="mt-0.5 whitespace-pre-wrap break-words italic text-ink-muted"
            style={{ fontSize: "0.85em" }}
            title={a.message}
          >
            “
            {a.fragments?.length ? (
              <ChatFragments fragments={a.fragments} />
            ) : (
              a.message
            )}
            ”
          </div>
        )}
      </div>
    </div>
  );
});

export function AlertsFeed({
  alerts,
  className,
  fontSize = 14,
  total = alerts.length,
}: {
  alerts: Alert[];
  total?: number;
  className?: string;
  /** Base row font size in pixels. */
  fontSize?: number;
}) {
  const { t } = useI18n();
  const { seen, thanked } = useAttention();
  const [mode, setMode] = useState<"fresh" | "pending" | "history">("history");
  const [last, setLast] = useState<string>();
  const history = useMemo(() => [...alerts].reverse(), [alerts]);
  const fresh = history.filter((a) => !seen.has(a.id));
  const pending = history.filter((a) => !thanked.has(a.id));
  const list = { fresh, pending, history }[mode];
  const scroll = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ id: string; offset: number } | null>(null);
  function remember() {
    const el = scroll.current;
    if (!el) return;
    const row = Array.from(
      el.querySelectorAll<HTMLElement>("[data-alert-id]"),
    ).find((r) => r.offsetTop + r.offsetHeight > el.scrollTop);
    anchor.current =
      row && el.scrollTop > 0
        ? { id: row.dataset.alertId!, offset: row.offsetTop - el.scrollTop }
        : null;
  }
  useLayoutEffect(() => {
    const el = scroll.current;
    const prev = anchor.current;
    if (!el || !prev) return;
    const row = Array.from(
      el.querySelectorAll<HTMLElement>("[data-alert-id]"),
    ).find((r) => r.dataset.alertId === prev.id);
    if (row) el.scrollTop = row.offsetTop - prev.offset;
    else remember();
  }, [alerts, mode, seen, thanked]);
  const toggle = useCallback((id: string, value: boolean) => {
    attention({ type: "thanks", id, value });
    setLast(value ? id : undefined);
  }, []);
  const undo =
    last &&
    thanked.has(last) &&
    history.some((a) => a.id === last) &&
    mode !== "history";
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex min-h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-border-soft px-1">
        {(["history", "fresh", "pending"] as const).map((key) => (
          <button
            key={key}
            className="shrink-0 rounded px-1.5 py-1.5 text-xs font-semibold text-ink-muted aria-pressed:bg-surface-3 aria-pressed:text-brass-text"
            aria-pressed={mode === key}
            onClick={() => {
              anchor.current = null;
              if (scroll.current) scroll.current.scrollTop = 0;
              setMode(key);
            }}
          >
            {t(`chat.${key}`, { n: { fresh, pending, history }[key].length })}
          </button>
        ))}
      </div>
      {(undo ||
        (mode === "fresh" && fresh.length > 0) ||
        (mode === "history" && total > history.length)) && (
        <div className="flex shrink-0 items-center justify-between px-2 py-1 text-xs text-brass-text">
          {mode === "fresh" && fresh.length > 0 && (
            <button
              onClick={() =>
                attention({ type: "seen", ids: fresh.map((a) => a.id) })
              }
            >
              {t("chat.alertSeen")}
            </button>
          )}
          {mode === "history" &&
            total > history.length &&
            t("chat.historyCount", { n: history.length, total })}
          {undo && (
            <button onClick={() => toggle(last, false)}>
              {t("chat.thankUndo")}
            </button>
          )}
        </div>
      )}

      <div
        ref={scroll}
        onScroll={remember}
        role="log"
        aria-live="polite"
        aria-label={t("chat.alerts.button")}
        className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
      >
        {list.length === 0 ? (
          <div className="grid h-full place-items-center p-5 text-center text-sm text-ink-faint">
            <div>
              <div className="mb-1 text-2xl" aria-hidden>
                <Bell className="size-5" aria-hidden />
              </div>
              {t(
                mode === "fresh"
                  ? "chat.noNew"
                  : mode === "pending"
                    ? "chat.nonePending"
                    : "chat.alerts.empty",
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 p-2">
            {list.map((a) => (
              <AlertRow
                key={a.id}
                a={a}
                fontSize={fontSize}
                thanked={thanked.has(a.id)}
                toggle={toggle}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
