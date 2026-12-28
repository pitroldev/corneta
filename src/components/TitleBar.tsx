import { useEffect, useState, type ReactNode } from "react";
import { Minus, Square, Copy, X } from "lucide-react";
import { cn } from "../lib/utils";
import { IS_TAURI } from "../lib/api";
import { useStore } from "../lib/store";
import { useHasTray } from "../lib/desktop";
import { useT } from "../lib/i18n";
import { Mascot } from "./decor";

async function getWin() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

export function TitleBar() {
  const t = useT();
  const [maximized, setMaximized] = useState(false);
  const hasTray = useHasTray();
  const minimizeToTray =
    useStore((s) => s.config?.settings.minimizeToTray ?? true) && hasTray;

  useEffect(() => {
    if (!IS_TAURI) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false,
      frame = 0,
      version = 0;
    void getWin().then(async (w) => {
      if (cancelled) return;
      const refresh = () => {
        cancelAnimationFrame(frame);
        const current = ++version;
        frame = requestAnimationFrame(() => {
          void w.isMaximized().then((value) => {
            if (!cancelled && current === version) setMaximized(value);
          });
        });
      };
      refresh();
      unlisten = await w.onResized(refresh);
      if (cancelled) unlisten();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      unlisten?.();
    };
  }, []);

  const min = async () => IS_TAURI && (await getWin()).minimize();
  const toggleMax = async () => IS_TAURI && (await getWin()).toggleMaximize();
  const close = async () => IS_TAURI && (await getWin()).close();

  return (
    <div
      data-tauri-drag-region
      data-beside-dialogs
      // An open dialog turns the pointer off everywhere else.
      className="pointer-events-auto flex h-9 shrink-0 items-center justify-between border-b border-border-soft bg-panel pl-3 select-none"
    >
      <div
        data-tauri-drag-region
        className="pointer-events-none flex items-center gap-2"
      >
        <div className="brand-tile brand-tile--small grid size-5 place-items-center rounded-[5px] bg-brass text-brass-ink">
          <Mascot className="size-3.5" />
        </div>
        <span className="font-display text-sm font-bold leading-none">
          Corneta
        </span>
        <span className="text-[11px] font-medium text-ink-faint">
          multi-stream
        </span>
      </div>

      <div className="flex h-full">
        <WinBtn onClick={min} label={t("chat.popout.win.minimize")}>
          <Minus className="size-4" strokeWidth={2.4} />
        </WinBtn>
        <WinBtn
          onClick={toggleMax}
          label={
            maximized
              ? t("chat.popout.win.restore")
              : t("chat.popout.win.maximize")
          }
        >
          {maximized ? (
            <Copy className="size-3.5" strokeWidth={2.2} />
          ) : (
            <Square className="size-3.5" strokeWidth={2.4} />
          )}
        </WinBtn>
        <WinBtn
          onClick={close}
          label={
            minimizeToTray
              ? t("shell.win.closeTray")
              : t("chat.popout.win.close")
          }
          danger
        >
          <X className="size-4" strokeWidth={2.4} />
        </WinBtn>
      </div>
    </div>
  );
}

function WinBtn({
  children,
  onClick,
  label,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-full w-12 place-items-center text-ink-muted transition-colors",
        danger
          ? "hover:bg-bad hover:text-night"
          : "hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
