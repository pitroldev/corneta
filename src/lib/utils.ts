import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function errMsg(e: unknown): string {
  return String(e).replace(/^Error:\s*/, "");
}

/** Answers like `work`, or fails with this reason when that takes longer than `ms`. */
export function within<T>(
  work: Promise<T>,
  ms: number,
  reason: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(reason)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export function fmtResolution(w: number, h: number, fps: number): string {
  const vertical = h > w;
  // Portrait resolution labels use width: 720×1280 is 720p portrait.
  const p = vertical ? w : h;
  return `${p}p${vertical ? " vertical" : ""} ${fps}fps`;
}

export function fmtUptime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export function uid(prefix = "t"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export async function openExternal(url: string): Promise<void> {
  try {
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("open_external", { url });
      return;
    }
  } catch {
    /* Fall back to browser navigation when native opening is unavailable. */
  }
  if (typeof window !== "undefined")
    window.open(url, "_blank", "noopener,noreferrer");
}

export { readableInk, readableOn } from "./contrast";

export function scrollIntoViewRespectingMotion(
  node: Element | null | undefined,
  block: ScrollLogicalPosition,
) {
  node?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block,
  });
}
