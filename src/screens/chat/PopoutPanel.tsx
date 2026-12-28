import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { cn } from "../../lib/utils";

/** Settings above the chat of the floating window, which stays in sight to show what they do. */
export function PopoutPanel({
  title,
  onClose,
  className,
  children,
}: {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const t = useT();
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    opener.current ??= document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector('[role="dialog"],[role="menu"],[role="listbox"]')
      )
        return;
      event.preventDefault();
      close.current();
    };
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("keydown", escape, true);
      // The panel took the focus away with it.
      if (document.activeElement === document.body)
        opener.current?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <section
      ref={panel}
      id="popout-settings"
      tabIndex={-1}
      aria-label={title}
      className={cn(
        "max-h-[50vh] shrink-0 overflow-y-auto border-b border-border-soft bg-surface-2 px-3 pb-3 text-sm outline-none!",
        className,
      )}
    >
      <div className="sticky top-0 z-1 -mx-3 flex h-10 items-center justify-between bg-surface-2 pr-1.5 pl-3">
        <h2 className="text-base">{title}</h2>
        <IconButton
          label={t("chat.side.close")}
          onClick={onClose}
          className="size-8"
        >
          <X className="size-4" />
        </IconButton>
      </div>
      {children}
    </section>
  );
}
