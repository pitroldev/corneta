import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useT } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { useMediaQuery } from "../../lib/useMediaQuery";
import { cn } from "../../lib/utils";

const clamp = (percent: number) => Math.max(15, Math.min(75, percent));

/** The chat and the alerts at the same time, with a divider between them that can be dragged. */
export function SplitPanels({
  chat,
  alerts,
}: {
  chat: ReactNode;
  alerts: ReactNode;
}) {
  const t = useT();
  const layout = useStore((s) => s.config?.settings.chatBothLayout ?? "auto");
  const alertsFirst = useStore(
    (s) => s.config?.settings.chatBothAlertsFirst ?? false,
  );
  const saved = useStore((s) => s.config?.settings.chatBothSplit ?? 35);
  const setSettings = useStore((s) => s.setSettings);
  const wide = useMediaQuery("(min-width: 820px)");
  const side = layout === "row" || (layout === "auto" && wide);
  const container = useRef<HTMLDivElement>(null);
  // Keep drag state local and persist only on release.
  const [split, setSplit] = useState(saved);
  useEffect(() => setSplit(saved), [saved]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      [side ? "ArrowRight" : "ArrowDown"]: 5,
      [side ? "ArrowLeft" : "ArrowUp"]: -5,
    }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = clamp(split + (alertsFirst ? step : -step));
    if (next === split) return;
    setSplit(next);
    setSettings({ chatBothSplit: next });
  };

  const onPointerDown = (event: ReactPointerEvent) => {
    event.preventDefault();
    const box = container.current!.getBoundingClientRect();
    let frame = 0;
    let latest = split;
    document.body.style.userSelect = "none";
    document.body.style.cursor = side ? "col-resize" : "row-resize";
    const move = (at: PointerEvent) => {
      const before = side
        ? (at.clientX - box.left) / box.width
        : (at.clientY - box.top) / box.height;
      latest = clamp(Math.round((alertsFirst ? before : 1 - before) * 100));
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSplit(latest));
    };
    const drop = () => {
      cancelAnimationFrame(frame);
      setSplit(latest);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
      setSettings({ chatBothSplit: latest });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };

  const panels = [
    <div key="chat" className="flex min-h-0 min-w-0 flex-1 flex-col">
      {chat}
    </div>,
    // WAI-ARIA separators support keyboard interaction; jsx-a11y treats this widget as decorative.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      key="divider"
      role="separator"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-orientation={side ? "vertical" : "horizontal"}
      aria-valuenow={split}
      aria-valuemin={15}
      aria-valuemax={75}
      aria-label={t("chat.popout.divider")}
      title={t("chat.popout.divider")}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className={cn(
        "shrink-0 touch-none bg-border-soft transition-colors hover:bg-brass focus-visible:bg-brass",
        side ? "w-1.5 cursor-col-resize" : "h-1.5 cursor-row-resize",
      )}
    />,
    <div
      key="alerts"
      style={{ flexBasis: `${split}%` }}
      className="flex min-h-0 min-w-0 shrink-0 grow-0 flex-col overflow-hidden"
    >
      {alerts}
    </div>,
  ];
  return (
    <div
      ref={container}
      className={cn(
        "flex min-h-0 flex-1 overflow-hidden",
        side ? "flex-row" : "flex-col",
      )}
    >
      {alertsFirst ? panels.reverse() : panels}
    </div>
  );
}
