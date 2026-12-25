import { MobileMenu } from "./mobile-menu";
import Link from "next/link";
import type { ReactNode } from "react";
import type { SiteCtaId } from "@/lib/telemetry-schema";

export interface NavItem {
  href: string;
  ctaId?: SiteCtaId;
  label: string;
}

export interface SiteNavCopy {
  aria: string;
  menu: string;
  items: NavItem[];
}

const LINK =
  "relative py-2 text-[0.88rem] font-[650] whitespace-nowrap text-muted transition-colors duration-150 " +
  "after:absolute after:inset-x-0 after:bottom-0.5 after:h-[3px] after:origin-right after:scale-x-0 after:bg-brass after:transition-transform after:duration-140 after:content-[''] " +
  "hover:text-cream hover:after:origin-left hover:after:scale-x-100 focus-visible:rounded-sm focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-brass";

export function SiteNav({
  copy,
  locale,
}: {
  copy: SiteNavCopy;
  locale: ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center gap-5 max-[1180px]:gap-3 max-[1024px]:contents">
      <nav
        className="flex items-center gap-6 max-[1180px]:gap-4 max-[1024px]:hidden"
        aria-label={copy.aria}
      >
        {copy.items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={LINK}
            data-telemetry-cta={item.ctaId}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <span
        aria-hidden="true"
        className="max-[1024px]:hidden h-5 w-px shrink-0 bg-border-soft"
      />
      <div className="max-[1024px]:col-start-2 max-[1024px]:row-start-1 max-[1024px]:justify-self-end">
        {locale}
      </div>
      <MobileMenu>
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-bold text-cream">
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M1 3h16M1 9h16M1 15h16" />
          </svg>
          {copy.menu}
        </summary>
        <nav
          aria-label={copy.aria}
          className="absolute left-0 grid max-h-[65svh] w-60 overflow-auto rounded-lg border border-border-soft bg-panel p-4 shadow-lg"
        >
          {copy.items.map((item) => (
            <a
              className={LINK}
              key={item.href}
              href={item.href}
              data-telemetry-cta={item.ctaId}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </MobileMenu>
    </div>
  );
}
