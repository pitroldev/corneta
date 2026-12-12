"use client";
import { useEffect, useRef, type ReactNode } from "react";
export function TocDetails({ children }: { children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (details.current && window.matchMedia("(min-width: 980px)").matches)
      details.current.open = true;
  }, []);
  return <details ref={details}>{children}</details>;
}
