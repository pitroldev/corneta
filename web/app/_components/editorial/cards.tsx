import Link from "next/link";
import type { ElementType, ReactNode } from "react";
import type { SiteCtaId } from "@/lib/telemetry-schema";
import { Unbroken } from "./unbroken";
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
  picture?: ReactNode;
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
  picture,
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
            <Unbroken>{title}</Unbroken>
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
      {picture ? (
        <div className="editorial-card__picture">{picture}</div>
      ) : null}
    </article>
  );
}
