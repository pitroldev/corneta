import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentType,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Check } from "lucide-react";
import { popupPlace } from "../lib/popupPlace";
import { cn } from "../lib/utils";

/** What the button that opens a popup must spread on itself. */
export interface PopupTrigger {
  ref: RefObject<HTMLButtonElement | null>;
  "aria-expanded": boolean;
  "aria-haspopup": "menu" | "dialog";
  "aria-controls": string | undefined;
  onClick: () => void;
  /** Closing gives the button its focus back, which would open its tip over what is below. */
  onFocus: (event: FocusEvent) => void;
}

const ClosePopup = createContext<() => void>(() => {});

const ITEMS = '[role^="menuitem"]:not(:disabled)';

/**
 * A small box next to its button; clicking away, Escape or leaving it closes it. With `menu`, its
 * children are `MenuItem`s and the arrow keys walk them.
 */
export function Popup({
  label,
  trigger,
  menu = false,
  align = "end",
  className,
  children,
}: {
  label: string;
  trigger: (props: PopupTrigger, open: boolean) => ReactNode;
  menu?: boolean;
  /** Which edge of the button the box lines up with. */
  align?: "start" | "end";
  className?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };
  return (
    <>
      {trigger(
        {
          ref: button,
          "aria-expanded": open,
          "aria-haspopup": menu ? "menu" : "dialog",
          "aria-controls": open ? id : undefined,
          onClick: () => setOpen((now) => !now),
          onFocus: (event) => open && event.preventDefault(),
        },
        open,
      )}
      {open && (
        <ClosePopup value={close}>
          <PopupBox
            id={id}
            label={label}
            menu={menu}
            align={align}
            button={button}
            onAway={() => setOpen(false)}
            onEscape={close}
            className={className}
          >
            {typeof children === "function" ? children(close) : children}
          </PopupBox>
        </ClosePopup>
      )}
    </>
  );
}

function PopupBox({
  id,
  label,
  menu,
  align,
  button,
  onAway,
  onEscape,
  className,
  children,
}: {
  id: string;
  label: string;
  menu: boolean;
  align: "start" | "end";
  button: RefObject<HTMLButtonElement | null>;
  onAway: () => void;
  onEscape: () => void;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const leave = useRef({ onAway, onEscape });
  useEffect(() => {
    leave.current = { onAway, onEscape };
  });

  useLayoutEffect(() => {
    const el = box.current!;
    // The top layer keeps scrolling areas and transformed parents from cutting or moving the box.
    el.showPopover?.();
    const place = () => {
      const at = button.current?.getBoundingClientRect();
      if (!at) return;
      const { left, top } = popupPlace(
        at,
        { width: el.offsetWidth, height: el.offsetHeight },
        { width: innerWidth, height: innerHeight },
        align,
      );
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(el);
    addEventListener("resize", place);
    addEventListener("scroll", place, { capture: true, passive: true });
    return () => {
      size.disconnect();
      removeEventListener("resize", place);
      removeEventListener("scroll", place, { capture: true });
    };
  }, [align, button]);

  useEffect(() => {
    const el = box.current!;
    el.focus({ preventScroll: true });
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!el.contains(target) && !button.current?.contains(target))
        leave.current.onAway();
    };
    // The window hears the key before a dialog around the button, which would close as well.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      leave.current.onEscape();
    };
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", escape, true);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("keydown", escape, true);
    };
  }, [button]);

  const walk = (event: ReactKeyboardEvent) => {
    if (!menu) return;
    const items = [...box.current!.querySelectorAll<HTMLElement>(ITEMS)];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: at + 1,
      ArrowUp: at < 0 ? items.length - 1 : at - 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (event.key === "Tab") onAway();
    if (next === undefined || items.length === 0) return;
    event.preventDefault();
    items[(next + items.length) % items.length].focus();
  };

  return (
    <div
      ref={box}
      id={id}
      popover="manual"
      role={menu ? "menu" : "dialog"}
      aria-label={label}
      tabIndex={-1}
      onKeyDown={walk}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (
          next &&
          !event.currentTarget.contains(next) &&
          !button.current?.contains(next)
        )
          onAway();
      }}
      className={cn(
        "fixed inset-auto z-[100] m-0 max-h-[calc(100vh-1rem)] max-w-[calc(100vw-1rem)] animate-[overlay-in_120ms_ease-out] overflow-y-auto rounded-md border-2 border-border bg-surface-2 text-sm text-ink outline-none pop",
        menu ? "min-w-52 p-1" : "w-72 p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

const ITEM =
  "flex min-h-9 w-full items-center gap-2.5 rounded-sm px-3 py-1.5 text-left font-semibold outline-none transition-colors hover:bg-surface-3 focus:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-45";

/** One action of a `menu` popup, which closes it. With `checked` it is a switch and stays open. */
export function MenuItem({
  icon: Icon,
  danger = false,
  checked,
  onClick,
  children,
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  icon?: ComponentType<{ className?: string }>;
  danger?: boolean;
  checked?: boolean;
  onClick: () => void;
}) {
  const close = useContext(ClosePopup);
  const toggles = checked !== undefined;
  return (
    <button
      type="button"
      role={toggles ? "menuitemcheckbox" : "menuitem"}
      aria-checked={checked}
      tabIndex={-1}
      onClick={() => {
        if (!toggles) close();
        onClick();
      }}
      className={cn(ITEM, danger ? "text-bad" : "text-ink", className)}
      {...rest}
    >
      {Icon && (
        <Icon
          className={cn(
            "size-4 shrink-0",
            danger ? "text-bad" : "text-ink-faint",
          )}
        />
      )}
      <span className="min-w-0 flex-1">{children}</span>
      {toggles && (
        <Check
          className={cn("size-4 shrink-0 text-ok", !checked && "invisible")}
          strokeWidth={3}
          aria-hidden
        />
      )}
    </button>
  );
}

/** Facts at the foot of a menu, such as technical data nobody needs at a glance. */
export function MenuNote({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 border-t border-border-soft px-3 py-2 text-xs leading-relaxed text-ink-muted">
      {children}
    </div>
  );
}
