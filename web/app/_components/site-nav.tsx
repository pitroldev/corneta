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

export function SiteNav({
  copy,
  locale,
  motion,
}: {
  copy: SiteNavCopy;
  locale: ReactNode;
  /** The motion button, for the menu of narrow phones. */
  motion: ReactNode;
}) {
  return (
    <>
      <nav className="b-nav" aria-label={copy.aria}>
        {copy.items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            data-telemetry-cta={item.ctaId}
          >
            {item.label}
          </Link>
        ))}
        {locale}
      </nav>
      <MobileMenu>
        <summary aria-label={copy.menu}>
          <svg viewBox="0 0 18 18" aria-hidden="true">
            <path d="M1 3h16M1 9h16M1 15h16" />
          </svg>
        </summary>
        <nav aria-label={copy.aria}>
          {copy.items.map((item) => (
            <a key={item.href} href={item.href} data-telemetry-cta={item.ctaId}>
              {item.label}
            </a>
          ))}
          {locale}
          {motion}
        </nav>
      </MobileMenu>
    </>
  );
}
