import { Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BarSteps } from "@/app/_components/decor";
import type { EditorialCategory } from "@/lib/editorial/types";
import type { SiteCtaId } from "@/lib/telemetry-schema";
import { TopicIcon } from "./topic-icons";
import { Unbroken } from "./unbroken";

export interface EditorialHubLink {
  href: string;
  label: string;
  current?: boolean;
  ctaId?: SiteCtaId;
}

export function EditorialTopics({
  title,
  opening,
  children,
}: {
  title: string;
  opening: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="editorial-topics">
      {opening}
      <h2>{title}</h2>
      <div className="editorial-topics__boxes">{children}</div>
    </div>
  );
}

/** From here on a single column of titles gets too tall beside the other topics. */
const WIDE_FROM = 8;

export function EditorialTopic({
  category,
  href,
  title,
  description,
  articles,
  ctaId,
}: {
  category: EditorialCategory;
  href: string;
  title: string;
  description: string;
  articles: readonly { href: string; title: string }[];
  ctaId?: SiteCtaId;
}) {
  return (
    <section
      className="editorial-topic"
      data-wide={articles.length >= WIDE_FROM || undefined}
    >
      <header>
        <TopicIcon category={category} />
        <div>
          <h3>
            <Link href={href}>{title}</Link>
          </h3>
          <p>{description}</p>
        </div>
      </header>
      <ul>
        {articles.map((article) => (
          <li key={article.href}>
            <Link href={article.href} data-telemetry-cta={ctaId}>
              <span>
                <Unbroken>{article.title}</Unbroken>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Plain form: it opens the search page, which filters while the person types. */
export function EditorialSearchBox({
  action,
  label,
  placeholder,
  submit,
}: {
  action: string;
  label: string;
  placeholder: string;
  submit: string;
}) {
  return (
    <form
      className="editorial-search-form"
      action={action}
      method="get"
      role="search"
    >
      <label htmlFor="editorial-hub-query">{label}</label>
      <div className="editorial-search-form__control">
        <Search aria-hidden="true" />
        <input
          id="editorial-hub-query"
          type="search"
          name="q"
          placeholder={placeholder}
          maxLength={120}
          enterKeyHint="search"
        />
        <button type="submit">{submit}</button>
      </div>
    </form>
  );
}

export function EditorialHubHero({
  title,
  description,
  breadcrumbs,
  navigationLabel,
  links = [],
  search,
  headingId = "editorial-hub-title",
}: {
  title: string;
  description: string;
  breadcrumbs: ReactNode;
  navigationLabel?: string;
  links?: readonly EditorialHubLink[];
  search?: ReactNode;
  headingId?: string;
}) {
  return (
    <section className="editorial-hub-hero" aria-labelledby={headingId}>
      <div className="editorial-hub-hero__inner">
        {breadcrumbs}
        <h1 id={headingId}>{title}</h1>
        <p className="editorial-hub-hero__description">{description}</p>
        {search}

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
