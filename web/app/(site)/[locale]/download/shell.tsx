import type { ReactNode } from "react";
import { BrandMark } from "@/app/_components/brand-mark";
import { Shell } from "@/app/_components/ui";
import { localePath, translator, type Locale } from "@/lib/i18n";

export function DownloadShell({
  locale,
  title,
  children,
}: {
  locale: Locale;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-b-[10px] [border-image:var(--bars)_1]">
        <Shell className="flex min-h-16 items-center">
          <a
            className="inline-flex min-h-11 items-center"
            href={localePath(locale)}
            aria-label={translator(locale)("hero.header.brand.aria")}
          >
            <BrandMark />
          </a>
        </Shell>
      </header>
      <Shell as="main" className="py-12 sm:py-16">
        <h1 className="text-[clamp(2.75rem,8vw,6rem)] leading-[0.92] tracking-[-0.042em]">
          {title}
        </h1>
        {children}
      </Shell>
    </>
  );
}
