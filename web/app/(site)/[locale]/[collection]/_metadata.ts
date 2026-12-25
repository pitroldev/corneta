import type { Metadata } from "next";
import { LOCALES, OG_LOCALE, type Locale } from "../../../../lib/i18n/locale";
import { pageTitle } from "../../../../lib/page-title";
import { siteUrl } from "../../../../lib/site";
import { socialImage } from "../../../../lib/social-image";

type MetadataAlternates = Partial<Record<Locale, string>>;

// hreflang must be reciprocal, so a page names its translations only when every language has one.
function completeSet(alternates: MetadataAlternates = {}) {
  return LOCALES.every((locale) => alternates[locale])
    ? (alternates as Record<Locale, string>)
    : undefined;
}

export function metadataRobots(index: boolean): Metadata["robots"] {
  return {
    index,
    follow: true,
    googleBot: {
      index,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  };
}

export function completeLanguageAlternates(
  canonical: string,
  alternates?: MetadataAlternates,
): Metadata["alternates"] {
  const complete = completeSet(alternates);
  return {
    canonical,
    // Empty alternates clear inherited home links when a translation is missing.
    languages: complete ? { ...complete, "x-default": complete.en } : {},
  };
}

function openGraphLocales(locale: Locale, isTranslated: boolean) {
  return {
    locale: OG_LOCALE[locale],
    ...(isTranslated
      ? {
          alternateLocale: LOCALES.filter((other) => other !== locale).map(
            (other) => OG_LOCALE[other],
          ),
        }
      : {}),
  };
}

interface EditorialMetadataOptions {
  locale: Locale;
  canonical: string;
  title: string;
  description: string;
  indexable: boolean;
  alternates?: MetadataAlternates;
  image?: {
    url: string;
    width: number;
    height: number;
    alt: string;
  };
  article?: {
    publishedTime: string;
    modifiedTime: string;
    author: string;
    authorUrl?: string;
    contentId: string;
  };
}

export function buildEditorialMetadata({
  locale,
  canonical,
  title,
  description,
  indexable,
  alternates,
  image = socialImage(locale),
  article,
}: EditorialMetadataOptions): Metadata {
  const socialTitle = `${title} — Corneta`;
  const commonOpenGraph = {
    url: canonical,
    siteName: "Corneta",
    title: socialTitle,
    description,
    ...openGraphLocales(locale, completeSet(alternates) !== undefined),
    images: [image],
  };

  return {
    metadataBase: siteUrl,
    title: pageTitle(title),
    description,
    alternates: completeLanguageAlternates(canonical, alternates),
    robots: metadataRobots(indexable),
    ...(article
      ? {
          authors: [
            {
              name: article.author,
              ...(article.authorUrl ? { url: article.authorUrl } : {}),
            },
          ],
          other: { "corneta:content-id": article.contentId },
        }
      : {}),
    openGraph: article
      ? {
          ...commonOpenGraph,
          type: "article",
          publishedTime: article.publishedTime,
          modifiedTime: article.modifiedTime,
          authors: [article.author],
        }
      : { ...commonOpenGraph, type: "website" },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}
