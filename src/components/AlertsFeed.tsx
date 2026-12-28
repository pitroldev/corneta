import { Bell, ListFilter } from "lucide-react";
import {
  memo,
  useMemo,
  useState,
  useCallback,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { attention, useAttention } from "../lib/liveAttention";
import { useFitRow } from "../lib/useFitRow";
import { cn } from "../lib/utils";
import { useI18n } from "../lib/i18n";
import { ALERT_KIND_META, alertDetail } from "../lib/alertText";
import { TIP_SERVICES } from "../lib/platforms";
import { IconButton, PlatformGlyph } from "./ui";
import { AHEAD, AlertCard, ThankLabel } from "./AlertLine";
import { ChatFragments } from "./ChatFragments";
import { PanelHead } from "./PanelHead";
import { MenuItem, Popup } from "./Popup";
import type { Alert, PlatformId } from "../lib/types";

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
  const action = t(thanked ? "chat.thanked" : "chat.thank");
  return (
    <div
      data-alert-id={a.id}
      style={{ fontSize }}
      className={cn(
        "[content-visibility:auto] [contain-intrinsic-size:auto_64px] flex items-start gap-2 rounded-sm border-l-4 bg-surface-2 px-2.5 py-2",
        accent.bar,
      )}
    >
      <span
        className="leading-none @max-[13rem]/alerts:hidden"
        style={{ fontSize: "1.25em" }}
        aria-hidden
      >
        {meta.emoji}
      </span>
      <div className="min-w-0 flex-1 @max-[13rem]/alerts:flex @max-[13rem]/alerts:flex-col">
        <div className="leading-tight @max-[13rem]/alerts:contents">
          <span>
            <span className={cn(AHEAD, "mr-1.5")}>
              {TIP_SERVICES[a.platform] ? (
                <span className="rounded-sm bg-surface-3 px-1 text-[0.62em] font-bold uppercase tracking-wide text-ink-faint">
                  {TIP_SERVICES[a.platform]}
                </span>
              ) : (
                <PlatformGlyph id={a.platform as PlatformId} size={13} />
              )}
            </span>
            <bdi className="font-bold wrap-anywhere">{a.user}</bdi>
          </span>
          {/* Floating, it takes the end of the first line with room for it; a narrow panel has none. */}
          <button
            type="button"
            aria-label={`${action}: ${a.user}`}
            aria-pressed={thanked}
            onClick={() => toggle(a.id, !thanked)}
            className="float-right ml-1.5 inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-surface px-2 text-xs font-semibold text-ink-muted hover:text-ink aria-pressed:text-ok @max-[13rem]/alerts:order-last @max-[13rem]/alerts:self-end"
          >
            <ThankLabel thanked={thanked} />
          </button>
        </div>
        <div className="text-ink-muted" style={{ fontSize: "0.85em" }}>
          {t(meta.verbKey)}
          {d && (
            <span className="font-bold text-ink wrap-anywhere"> · {d}</span>
          )}
          {/* Rewards, gifts, charities and upgrades name what was given. */}
          {a.title && (a.kind !== "superchat" || a.image) && (
            <span className="text-ink wrap-anywhere"> · {a.title}</span>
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
            className="mt-0.5 whitespace-pre-wrap italic text-ink-muted wrap-anywhere"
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

const LISTS = ["history", "fresh", "pending"] as const;
type List = (typeof LISTS)[number];
const SMALL_ACTION = "h-8 rounded px-1.5 font-semibold hover:bg-surface-2";

export function AlertsFeed({
  alerts,
  className,
  fontSize = 14,
  total = alerts.length,
  action,
  roomy = false,
}: {
  alerts: Alert[];
  total?: number;
  /** At the end of the line of lists. */
  action?: ReactNode;
  className?: string;
  /** Base row font size in pixels. */
  fontSize?: number;
  /** A panel of the big window: it says its name, and the lists go to a menu. */
  roomy?: boolean;
}) {
  const { t } = useI18n();
  const { seen, thanked } = useAttention();
  const [mode, setMode] = useState<List>("history");
  const [last, setLast] = useState<string>();
  const history = useMemo(() => [...alerts].reverse(), [alerts]);
  const fresh = history.filter((a) => !seen.has(a.id));
  const pending = history.filter((a) => !thanked.has(a.id));
  const listed = { history, fresh, pending };
  const list = listed[mode];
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
  const show = (key: List) => {
    anchor.current = null;
    if (scroll.current) scroll.current.scrollTop = 0;
    setMode(key);
  };
  const undo =
    last &&
    thanked.has(last) &&
    history.some((a) => a.id === last) &&
    mode !== "history";
  return (
    <div className={cn("@container/alerts flex min-h-0 flex-col", className)}>
      {roomy ? (
        <PanelHead
          icon={Bell}
          title={t("chat.alerts.button")}
          count={pending.length}
        >
          <Popup
            menu
            label={t("chat.alerts.which")}
            trigger={(props, open) => (
              <IconButton
                label={t("chat.alerts.which")}
                on={open || mode !== "history"}
                {...props}
              >
                <ListFilter className="size-4" />
              </IconButton>
            )}
          >
            {(close) =>
              LISTS.map((key) => (
                <MenuItem
                  key={key}
                  checked={mode === key}
                  onClick={() => {
                    show(key);
                    close();
                  }}
                >
                  {t(`chat.${key}`)} · {listed[key].length}
                </MenuItem>
              ))
            }
          </Popup>
          {action}
        </PanelHead>
      ) : (
        <ListTabs
          mode={mode}
          count={(key) => listed[key].length}
          onShow={show}
          action={action}
        />
      )}
      {(undo ||
        (mode === "fresh" && fresh.length > 0) ||
        (mode === "history" && total > history.length)) && (
        <div className="flex min-h-8 shrink-0 items-center px-1 text-xs text-brass-text">
          {mode === "fresh" && fresh.length > 0 && (
            <button
              type="button"
              className={SMALL_ACTION}
              onClick={() =>
                attention({ type: "seen", ids: fresh.map((a) => a.id) })
              }
            >
              {t("chat.alertSeen")}
            </button>
          )}
          {mode === "history" && total > history.length && (
            <span className="px-1.5">
              {t("chat.historyCount", { n: history.length, total })}
            </span>
          )}
          {undo && (
            <button
              type="button"
              className={cn(SMALL_ACTION, "ml-auto")}
              onClick={() => toggle(last, false)}
            >
              {t("core.undo")}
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
          <div className="grid h-full place-items-center p-5 text-center text-sm text-balance text-ink-muted">
            <div>
              {!roomy && <Bell className="mx-auto mb-2 size-5" aria-hidden />}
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
            {list.map((a) =>
              roomy ? (
                <AlertCard
                  key={a.id}
                  alert={a}
                  fontSize={fontSize}
                  thanked={thanked.has(a.id)}
                  toggle={toggle}
                />
              ) : (
                <AlertRow
                  key={a.id}
                  a={a}
                  fontSize={fontSize}
                  thanked={thanked.has(a.id)}
                  toggle={toggle}
                />
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ListTabs({
  mode,
  count,
  onShow,
  action,
}: {
  mode: List;
  count: (key: List) => number;
  onShow: (key: List) => void;
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const lists = useFitRow(3);
  return (
    <div
      ref={lists}
      className="group/lists flex min-h-10 shrink-0 items-center gap-0.5 overflow-hidden border-b border-border-soft px-1 data-[fit~=3]:flex-wrap"
    >
      {LISTS.map((key) => (
        <button
          key={key}
          type="button"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded px-1.5 text-xs font-semibold text-ink-muted hover:text-ink aria-pressed:bg-surface-3 aria-pressed:text-brass-text"
          aria-label={`${t(`chat.${key}`)}, ${count(key)}`}
          aria-pressed={mode === key}
          onClick={() => onShow(key)}
        >
          {t(`chat.${key}`)}
          <span
            className={cn(
              "tabular-nums",
              key === "history"
                ? "group-data-[fit~=1]/lists:hidden"
                : "group-data-[fit~=2]/lists:hidden",
            )}
          >
            {count(key)}
          </span>
        </button>
      ))}
      {action && (
        <span className="ml-auto flex group-data-[fit~=3]/lists:hidden">
          {action}
        </span>
      )}
    </div>
  );
}
