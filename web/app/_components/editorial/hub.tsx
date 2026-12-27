import Link from "next/link";
import type { ReactNode } from "react";
import { BarSteps } from "@/app/_components/decor";
import type { SiteCtaId } from "@/lib/telemetry-schema";

export interface EditorialHubLink {
  href: string;
  label: string;
  current?: boolean;
  ctaId?: SiteCtaId;
}

export function EditorialTopicDirectory({
  id = "categories",
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;

  return (
    <section
      id={id}
      className="editorial-topic-directory"
      aria-labelledby={headingId}
    >
      <div className="editorial-topic-directory__inner">
        <header className="editorial-topic-directory__header">
          <p className="editorial-topic-directory__eyebrow">{title}</p>
          <h2 id={headingId}>{description}</h2>
        </header>
        <ul className="editorial-topic-directory__list">{children}</ul>
      </div>
    </section>
  );
}

export function EditorialTopicLink({
  href,
  title,
  description,
  countLabel,
}: {
  href: string;
  title: string;
  description: string;
  countLabel?: string;
}) {
  return (
    <li className="editorial-topic-directory__item">
      <Link href={href} className="editorial-topic-directory__link">
        <span className="editorial-topic-directory__copy">
          <span className="editorial-topic-directory__title">{title}</span>
          <span className="editorial-topic-directory__description">
            {description}
          </span>
        </span>
        {countLabel ? (
          <span className="editorial-topic-directory__count">{countLabel}</span>
        ) : null}
        <span className="editorial-topic-directory__arrow" aria-hidden="true">
          →
        </span>
      </Link>
    </li>
  );
}

export function EditorialHubHero({
  title,
  description,
  breadcrumbs,
  navigationLabel,
  links = [],
  headingId = "editorial-hub-title",
}: {
  title: string;
  description: string;
  breadcrumbs: ReactNode;
  navigationLabel?: string;
  links?: readonly EditorialHubLink[];
  headingId?: string;
}) {
  return (
    <section className="editorial-hub-hero" aria-labelledby={headingId}>
      <div className="editorial-hub-hero__inner">
        {breadcrumbs}
        <h1 id={headingId}>{title}</h1>
        <p className="editorial-hub-hero__description">{description}</p>

        {links.length > 0 && navigationLabel ? (
          <nav className="editorial-hub-hero__nav" aria-label={navigationLabel}>
            <ul>
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={link.current ? "page" : undefined}
                    data-telemetry-cta={link.ctaId}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      <BarSteps className="editorial-hub-hero__bars" />
    </section>
  );
}

export function EditorialCategorySection({
  id,
  title,
  description,
  action,
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      className="editorial-category-section"
      aria-labelledby={headingId}
    >
      <header className="editorial-category-section__header">
        <div>
          <h2 id={headingId}>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action ? (
          <div className="editorial-category-section__action">{action}</div>
        ) : null}
      </header>
      {children}
    </section>
  );
}

export * from "./cards";
