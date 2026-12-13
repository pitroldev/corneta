"use client";
import { useState, useSyncExternalStore } from "react";
const subscribe = () => () => {};
export function DownloadNote({
  note,
  copy,
  copied,
  failed,
  href,
}: {
  note: string;
  copy: string;
  copied: string;
  failed: string;
  href: string;
}) {
  const visible = useSyncExternalStore(
    subscribe,
    () =>
      !/Windows NT/i.test(navigator.userAgent) ||
      /Android|Mobile/i.test(navigator.userAgent),
    () => false,
  );
  const [result, setResult] = useState<"ok" | "error">();
  if (!visible) return null;
  const link = new URL(href, window.location.origin).href;
  return (
    <aside className="flex flex-wrap items-center justify-center gap-x-3 text-sm text-ink-muted">
      <span>{note}</span>
      <button
        type="button"
        className="min-h-11 font-bold text-brass underline underline-offset-4"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setResult("ok");
          } catch {
            setResult("error");
          }
        }}
      >
        {copy}
      </button>
      <span role="status" className="basis-full">
        {result === "ok" ? (
          copied
        ) : result === "error" ? (
          <>
            {failed}
            <input
              className="block w-full text-center"
              aria-label={copy}
              readOnly
              onFocus={(e) => e.target.select()}
              value={link}
            />
          </>
        ) : null}
      </span>
    </aside>
  );
}
