"use client";

import {
  useEffect,
  useEffectEvent,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { motion } from "./motion";

const server = typeof window === "undefined";
const nothing = () => () => {};
const moving = () => false;

export function useCalm() {
  return useSyncExternalStore(
    server ? nothing : motion().watch,
    server ? moving : motion().calm,
    moving,
  );
}

/** Tells a demo when it takes over the screen and when it leaves it. */
export function useSeen(
  node: RefObject<Element | null>,
  onChange: (seen: boolean) => void,
  margin = "-35% 0px",
) {
  const tell = useEffectEvent(onChange);
  useEffect(() => {
    const element = node.current;
    if (!element) return;
    let seen = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting === seen) return;
        seen = entry.isIntersecting;
        tell(seen);
      },
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [node, margin]);
}
