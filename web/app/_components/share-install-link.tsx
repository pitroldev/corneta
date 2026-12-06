"use client";

import { useState } from "react";

type Feedback = "idle" | "pending" | "copied" | "manual";

export function ShareInstallLink({
  href,
  copy,
  className = "items-center",
}: {
  href: string;
  copy: { share: string; copied: string; manual: string; link: string };
  className?: string;
}) {
  const [feedback, setFeedback] = useState<Feedback>("idle");

  async function share() {
    setFeedback("pending");

    if (navigator.share) {
      try {
        await navigator.share({ url: href });
        setFeedback("idle");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setFeedback("idle");
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(href);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return (
    <div
      className={`hidden w-full max-w-[440px] flex-col [@media(pointer:coarse)]:flex ${className}`}
    >
      <button
        type="button"
        onClick={share}
        disabled={feedback === "pending"}
        className="min-h-11 rounded-md px-3 text-sm font-bold text-ink-muted underline underline-offset-4 hover:text-tomato-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
      >
        {copy.share}
      </button>
      <p role="status" className="text-sm text-ink-muted">
        {feedback === "copied" && copy.copied}
        {feedback === "manual" && copy.manual}
      </p>
      {feedback === "manual" && (
        <input
          type="url"
          aria-label={copy.link}
          value={href}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          className="mt-2 min-h-11 w-full rounded-md border border-paper-line bg-paper-raised px-3 text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-tomato"
        />
      )}
    </div>
  );
}
