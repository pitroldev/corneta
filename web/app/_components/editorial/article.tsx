import { TocDetails } from "./toc-details";
import Link from "next/link";
import type { ReactNode } from "react";
import { InfoIcon } from "@/app/_components/icons";
import { cn } from "@/app/_components/ui";
import type { TocItem } from "@/lib/editorial/types";
import { Unbroken } from "./unbroken";

export interface EditorialMetaItem {
  label: string;
  value: ReactNode;
  dateTime?: string;
}

export function EditorialMeta({
  items,
  label,
}: {
  items: readonly EditorialMetaItem[];
  label?: string;
}) {
  return (
    <dl className="editorial-meta" aria-label={label}>
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`}>
          <dt>{item.label}</dt>
          <dd>
            {item.dateTime && typeof item.value === "string" ? (
              <time dateTime={item.dateTime}>{item.value}</time>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function EditorialArticleHeader({
  label,
  title,
  summary,
  breadcrumbs,
  meta,
  notice,
  headingId = "editorial-article-title",
}: {
  label: string;
  title: string;
  summary: string;
  breadcrumbs?: ReactNode;
  meta?: ReactNode;
  notice?: ReactNode;
  headingId?: string;
}) {
  return (
    <header className="editorial-article-header">
      <div className="editorial-article-header__stage">
        <div className="editorial-article-header__copy">
          {breadcrumbs}
          <p className="editorial-article-header__label">{label}</p>
          <h1 id={headingId}>
            <Unbroken>{title}</Unbroken>
          </h1>
          <p className="editorial-article-header__summary">
            <Unbroken>{summary}</Unbroken>
          </p>
          {notice ? (
            <div className="editorial-article-header__notice">{notice}</div>
          ) : null}
        </div>
        {meta ? (
          <div className="editorial-article-header__meta">{meta}</div>
        ) : null}
      </div>
    </header>
  );
}

export function EditorialArticleShell({
  sidebar,
  children,
  after,
  labelledBy = "editorial-article-title",
}: {
  sidebar?: ReactNode;
  children: ReactNode;
  after?: ReactNode;
  labelledBy?: string;
}) {
  return (
    <div
      className={cn("editorial-article-shell", !sidebar && "is-single-column")}
    >
      {sidebar ? (
        <aside className="editorial-article-shell__sidebar">{sidebar}</aside>
      ) : null}
      <article
        className="editorial-article-shell__article"
        aria-labelledby={labelledBy}
      >
        {children}
        {after ? (
          <footer className="editorial-article-after">{after}</footer>
        ) : null}
      </article>
    </div>
  );
}

export function EditorialBody({ children }: { children: ReactNode }) {
  return <div className="editorial-prose">{children}</div>;
}

export type EditorialTocItem = TocItem;

function TocItems({ items }: { items: readonly EditorialTocItem[] }) {
  return (
    <ol>
      {items.map((item) => (
        <li key={item.id} data-level={item.level ?? 2}>
          <a href={`#${item.id}`}>{item.title}</a>
          {item.children?.length ? <TocItems items={item.children} /> : null}
        </li>
      ))}
    </ol>
  );
}

export function EditorialToc({
  label,
  title,
  items,
}: {
  label: string;
  title: string;
  items: readonly EditorialTocItem[];
}) {
  if (items.length === 0) return null;
  return (
    <nav className="editorial-toc" aria-label={label}>
      <TocDetails>
        <summary>{title}</summary>
        <TocItems items={items} />
      </TocDetails>
    </nav>
  );
}

export interface EditorialRelatedItem {
  href: string;
  title: string;
  summary?: string;
  label?: string;
}

export function EditorialRelated({
  title,
  items,
  headingId = "editorial-related-title",
}: {
  title: string;
  items: readonly EditorialRelatedItem[];
  headingId?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="editorial-related" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} data-telemetry-cta="content_related">
              {item.label ? <span>{item.label}</span> : null}
              <strong>
                <Unbroken>{item.title}</Unbroken>
              </strong>
              {item.summary ? <small>{item.summary}</small> : null}
              <b aria-hidden="true">→</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface EditorialSourceItem {
  href: string;
  title: string;
  /** When the page was last read against the article, already in the reader's language. */
  checked?: string;
}

/** The outside pages an article was checked against, so its numbers can be verified. */
export function EditorialSources({
  title,
  items,
  headingId = "editorial-sources-title",
}: {
  title: string;
  items: readonly EditorialSourceItem[];
  headingId?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="editorial-sources" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <a href={item.href} rel="noopener noreferrer" target="_blank">
              {item.title}
            </a>
            <small>
              {new URL(item.href).hostname.replace(/^www\./, "")}
              {item.checked ? ` · ${item.checked}` : null}
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EditorialCallout({
  label,
  tone = "note",
  children,
}: {
  label: string;
  tone?: "note" | "warning" | "important" | "limit";
  children: ReactNode;
}) {
  return (
    <aside className="editorial-callout" data-tone={tone} aria-label={label}>
      <InfoIcon />
      <div>
        <strong>{label}</strong>
        <div>{children}</div>
      </div>
    </aside>
  );
}

export function EditorialEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="editorial-empty-state">
      <h2>{title}</h2>
      <p>{description}</p>
      {action ? (
        <div className="editorial-empty-state__action">{action}</div>
      ) : null}
    </section>
  );
}
