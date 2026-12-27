import { ImageResponse } from "next/og";
import { listPublishedEditorial } from "@/lib/editorial/server";
import type { PublishedEditorialDocument } from "@/lib/editorial/types";
import { editorialCategoryCopy, editorialCopy } from "@/lib/editorial-copy";
import type { Locale } from "@/lib/i18n";
import { SOCIAL_IMAGE_SIZE } from "@/lib/social-image";
import { cardFonts } from "./fonts";
import { BrandMark, CardBars, CardFrame, Words } from "./parts";

const TAGLINE: Record<Locale, string> = {
  "pt-BR": "Multistream local e gratuito · Windows, macOS e Linux",
  en: "Free local multistream · Windows, macOS and Linux",
  es: "Multistream local y gratuito · Windows, macOS y Linux",
};

export type ArticleCardParams = Promise<{
  collection: string;
  category: string;
  slug: string;
}>;

// Longer titles step down so up to ~80 characters still fit in three lines.
function titleSize(title: string) {
  if (title.length <= 36) return 90;
  if (title.length <= 56) return 76;
  if (title.length <= 76) return 66;
  return 58;
}

export async function articleCardParams(locale: Locale) {
  const documents = await listPublishedEditorial({ locale });
  return documents.map(({ frontmatter: { collection, category, slug } }) => ({
    collection,
    category,
    slug,
  }));
}

export async function articleCardResponse(
  locale: Locale,
  params: ArticleCardParams,
) {
  const { collection, category, slug } = await params;
  const document = (await listPublishedEditorial({ locale })).find(
    ({ frontmatter }) =>
      frontmatter.collection === collection &&
      frontmatter.category === category &&
      frontmatter.slug === slug,
  );
  if (!document) return new Response(null, { status: 404 });
  return articleCard(document);
}

async function articleCard({ frontmatter }: PublishedEditorialDocument) {
  const { locale, collection, category, title } = frontmatter;
  const section = `${editorialCopy(locale).chrome[collection]} · ${editorialCategoryCopy(locale, category).title}`;

  return new ImageResponse(
    <CardFrame>
      <CardBars heights={[20, 28, 36, 44, 52, 60, 68]} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 26,
        }}
      >
        <BrandMark />
        <span>{section}</span>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
        }}
      >
        <Words text={title} size={titleSize(title)} wrap />
      </div>
      <span style={{ marginBottom: 40, fontSize: 24 }}>{TAGLINE[locale]}</span>
    </CardFrame>,
    { ...SOCIAL_IMAGE_SIZE, fonts: await cardFonts() },
  );
}
