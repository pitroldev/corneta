import { useRef, type ReactNode, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "../lib/utils";

/** Outside the DOM of the dialog, yet pressing it must not close the dialog. */
const BESIDE = "[data-radix-popper-content-wrapper], [data-beside-dialogs]";
const isBeside = (target: EventTarget | null) =>
  target instanceof Element && target.closest(BESIDE) !== null;

/**
 * Starts below the title bar, so the window can still be moved, minimized and closed. lockOutside
 * blocks outside clicks and Escape. Preserve the opening focus target when no Dialog.Trigger exists.
 */
export function Modal({
  title,
  onClose,
  children,
  className,
  lockOutside = false,
  onEscape,
  initialFocusRef,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  lockOutside?: boolean;
  /** Returns true when Escape was for something inside the dialog, which then stays open. */
  onEscape?: () => boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}) {
  const returnFocus = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-x-0 bottom-0 top-9 z-[90] bg-night/80 data-[state=open]:animate-[overlay-in_120ms_ease-out]" />
        <Dialog.Content
          ref={box}
          aria-describedby={undefined}
          onPointerDownOutside={(e) => {
            if (isBeside(e.detail.originalEvent.target) || lockOutside)
              e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (isBeside(e.detail.originalEvent.target) || lockOutside)
              e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (lockOutside || onEscape?.()) e.preventDefault();
          }}
          onOpenAutoFocus={(e) => {
            const active = document.activeElement;
            returnFocus.current =
              active instanceof HTMLElement && active !== document.body
                ? active
                : null;
            e.preventDefault();
            // Without a better place, the box itself: a hurried Enter presses nothing in it.
            (initialFocusRef?.current ?? box.current)?.focus();
          }}
          onCloseAutoFocus={(e) => {
            const el = returnFocus.current;
            if (!el?.isConnected) return;
            e.preventDefault();
            el.focus({ preventScroll: true });
          }}
          className={cn(
            "fixed left-1/2 top-[calc(50%+1.125rem)] z-[90] max-h-(--dialog-room) w-[calc(100%-3rem)] -translate-x-1/2 -translate-y-1/2 flex flex-col overflow-visible outline-none",
            "data-[state=open]:animate-[modal-in_150ms_ease-out]",
            className,
          )}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="min-h-0 overflow-y-auto overscroll-contain [border-radius:inherit]">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
