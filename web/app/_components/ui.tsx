import type { ReactNode } from "react";
import { twMerge } from "tailwind-merge";

// Tailwind conflicts follow stylesheet order; twMerge makes the caller's last utility win.
export function cn(...parts: (string | false | null | undefined)[]) {
  return twMerge(parts.filter(Boolean).join(" "));
}

export function Shell({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "header" | "footer" | "main";
}) {
  return (
    <Tag
      className={cn(
        "mx-auto w-[min(calc(100%-3rem),1220px)] max-[980px]:w-[min(calc(100%-2.5rem),780px)] max-[760px]:w-[min(calc(100%-2rem),560px)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export const downloadButton = cn(
  "inline-flex min-h-[62px] items-center justify-center gap-3 bg-tomato px-6",
  "text-[1.15rem] leading-none font-[850] tracking-[-0.01em] text-ink",
  "max-[760px]:gap-2.5 max-[760px]:px-4.5 max-[760px]:text-[1.05rem]",
  "transition-colors duration-140 hover:bg-brass",
  "[&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:fill-none [&>svg]:stroke-current [&>svg]:[stroke-linecap:round] [&>svg]:[stroke-linejoin:round] [&>svg]:[stroke-width:2.4]",
);
