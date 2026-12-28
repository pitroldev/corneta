import { useRef, useState, type RefAttributes } from "react";

/**
 * For two buttons that take each other's place: when the one with the keyboard leaves, the next one
 * gets it.
 */
export function useHandOver(): RefAttributes<HTMLButtonElement> {
  const had = useRef(false);
  const [props] = useState(() => ({
    ref: (button: HTMLButtonElement | null) => {
      if (!button) return;
      if (had.current) button.focus({ preventScroll: true });
      had.current = false;
      return () => {
        had.current = document.activeElement === button;
      };
    },
  }));
  return props;
}
