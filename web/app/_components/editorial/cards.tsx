import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import type { SiteCtaId } from "@/lib/telemetry-schema";
export function EditorialCardGrid({ children }: { children: ReactNode }) {
  return <div className="editorial-card-grid">{children}</div>;
}

export interface EditorialCardProps {
  href: string;
  title: string;
  summary: string;
  label?: string;
  meta?: ReactNode;
  ctaLabel: string;
  featured?: boolean;
  headingAs?: "h2" | "h3";
  ctaId?: SiteCtaId;
}

export function EditorialCard({
  href,
  title,
  summary,
  label,
  meta,
  ctaLabel,
  featured = false,
  headingAs = "h3",
  ctaId,
}: EditorialCardProps) {
  const Heading = headingAs as ElementType;
  return (
    <article
      className={
        featured ? "editorial-card editorial-card--featured" : "editorial-card"
      }
    >
      <div className="editorial-card__copy">
        {label ? <p className="editorial-card__label">{label}</p> : null}
        <Heading className="editorial-card__title">
          <Link href={href} data-telemetry-cta={ctaId}>
            {title}
          </Link>
        </Heading>
        <p className="editorial-card__summary">{summary}</p>
        <div className="editorial-card__foot">
          {meta ? <div className="editorial-card__meta">{meta}</div> : <span />}
          <Link
            className="editorial-card__cta"
            href={href}
            data-telemetry-cta={ctaId}
          >
            {ctaLabel} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
