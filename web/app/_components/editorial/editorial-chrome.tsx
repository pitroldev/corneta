import { LocaleLink, SearchLocaleLink } from "../locale-switch";
import "./editorial.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/app/_components/brand-mark";
import { SiteFooter } from "@/app/_sections/closing";
import { translator, type Locale } from "@/lib/i18n";
import type { SiteCtaId } from "@/lib/telemetry-schema";

export interface EditorialChromeLink {
  href: string;
  label: string;
  ariaLabel?: string;
  hrefLang?: string;
  ctaId?: SiteCtaId;
}

export interface EditorialLanguageLink {
  href: string;
  label: string;
  locale: Locale;
}

export interface EditorialChromeLinks {
  home: EditorialChromeLink;
  help: EditorialChromeLink;
  guides: EditorialChromeLink;
  search: EditorialChromeLink;
  languages: EditorialLanguageLink[];
  download: EditorialChromeLink;
}

export interface EditorialHeaderProps {
  locale: Locale;
  links: EditorialChromeLinks;
  current?: "home" | "help" | "guides" | "search";
  navLabel: string;
}

export function EditorialHeader({
  locale,
  links,
  current,
  navLabel,
}: EditorialHeaderProps) {
  const navigation = [
    ["home", links.home],
    ["help", links.help],
    ["guides", links.guides],
    ["search", links.search],
  ] as const;

  const LanguageLink = current === "search" ? SearchLocaleLink : LocaleLink;
  return (
    <header className="editorial-header" data-locale={locale}>
      <div className="editorial-header__inner">
        <Link
          className="editorial-header__brand"
          href={links.home.href}
          aria-label={links.home.ariaLabel ?? links.home.label}
        >
          <BrandMark tight />
        </Link>

        <nav className="editorial-header__nav" aria-label={navLabel}>
          <ul>
            {navigation.map(([key, item]) => (
              <li key={key}>
                <Link
                  href={item.href}
                  aria-current={current === key ? "page" : undefined}
                  hrefLang={item.hrefLang}
                  data-telemetry-cta={item.ctaId}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {links.languages.length > 0 ? (
          <div
            className="editorial-header__languages"
            role="group"
            aria-label={translator(locale)("hero.nav.lang")}
          >
            {links.languages.map((language) => (
              <LanguageLink
                key={language.locale}
                className="editorial-header__language"
                href={language.href}
                hrefLang={language.locale}
                lang={language.locale}
              >
                {language.label}
              </LanguageLink>
            ))}
          </div>
        ) : null}

        <a
          className="editorial-header__download"
          href={links.download.href}
          hrefLang={links.download.hrefLang}
        >
          {links.download.label}
        </a>
      </div>
    </header>
  );
}

export interface EditorialChromeProps extends EditorialHeaderProps {
  children: ReactNode;
  skipLabel: string;
  footer?: ReactNode;
  mainId?: string;
}

export function EditorialChrome({
  children,
  footer,
  skipLabel,
  mainId = "editorial-main",
  ...header
}: EditorialChromeProps) {
  const resolvedFooter = footer ?? (
    <SiteFooter t={translator(header.locale)} locale={header.locale} />
  );

  return (
    <div className="editorial-chrome" data-locale={header.locale}>
      <a className="editorial-skip-link" href={`#${mainId}`}>
        {skipLabel}
      </a>
      <EditorialHeader {...header} />
      <main id={mainId} className="editorial-main" tabIndex={-1}>
        {children}
      </main>
      {resolvedFooter}
    </div>
  );
}
