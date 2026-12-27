"use client";

import type { ReactNode } from "react";

export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <details
      className="b-menu"
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a"))
          event.currentTarget.open = false;
      }}
    >
      {children}
    </details>
  );
}
