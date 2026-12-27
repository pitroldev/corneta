import type { Locale } from "./i18n";
import { siteUrl } from "./site";

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 } as const;

const SOCIAL_IMAGE: Record<Locale, { path: string; alt: string }> = {
  "pt-BR": {
    path: "/opengraph-image",
    alt: "Corneta: sua live em todas as plataformas. De graça.",
  },
  en: {
    path: "/opengraph-image/en",
    alt: "Corneta: your stream on every platform. For free.",
  },
  es: {
    path: "/opengraph-image/es",
    alt: "Corneta: tu stream en todas las plataformas. Gratis.",
  },
};

/** The share card in the page's language, ready for Open Graph and X. */
export function socialImage(locale: Locale) {
  const { path, alt } = SOCIAL_IMAGE[locale];
  return {
    url: new URL(path, siteUrl).toString(),
    alt,
    ...SOCIAL_IMAGE_SIZE,
  };
}

/** The article's own card, served under the article's public path. */
export function articleSocialImage({
  href,
  frontmatter,
}: {
  href: string;
  frontmatter: { title: string };
}) {
  return {
    url: new URL(`/opengraph-image${href}`, siteUrl).toString(),
    alt: `${frontmatter.title} — Corneta`,
    ...SOCIAL_IMAGE_SIZE,
  };
}
