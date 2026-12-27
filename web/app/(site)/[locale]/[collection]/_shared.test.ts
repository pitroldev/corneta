import { describe, expect, it } from "vitest";
import {
  buildEditorialMetadata,
  completeLanguageAlternates,
} from "./_metadata";

describe("editorial metadata boundary", () => {
  it("keeps its own canonical URL and marks empty hubs as noindex", () => {
    const metadata = buildEditorialMetadata({
      locale: "pt-BR",
      canonical: "/help",
      title: "Central de ajuda",
      description: "Respostas verificadas para diagnosticar a Corneta.",
      indexable: false,
    });

    expect(metadata).toMatchObject({
      metadataBase: expect.any(URL),
      alternates: { canonical: "/help", languages: {} },
      robots: {
        index: false,
        follow: true,
        googleBot: { index: false, follow: true },
      },
      openGraph: { url: "/help", type: "website" },
    });
  });

  it("omits hreflang for partial translations", () => {
    const missing = { canonical: "/guides/quality", languages: {} };
    expect(
      completeLanguageAlternates("/guides/quality", {
        "pt-BR": "/guides/quality",
      }),
    ).toEqual(missing);
    expect(
      completeLanguageAlternates("/guides/quality", {
        "pt-BR": "/guides/quality",
        en: "/en/guides/quality",
      }),
    ).toEqual(missing);
  });

  it("emits the complete translation set and factual article hero in Open Graph", () => {
    const metadata = buildEditorialMetadata({
      locale: "en",
      canonical: "/en/guides/quality/choose-bitrate",
      title: "How to choose bitrate",
      description:
        "A tested workflow for choosing a stable streaming bitrate in Corneta.",
      indexable: true,
      alternates: {
        "pt-BR": "/guides/quality/choose-bitrate",
        en: "/en/guides/quality/choose-bitrate",
        es: "/es/guides/quality/choose-bitrate",
      },
      image: {
        url: "/images/editorial/guides/choose-bitrate.webp",
        width: 1600,
        height: 900,
        alt: "Corneta quality controls showing the bitrate field",
      },
      article: {
        publishedTime: "2026-08-01",
        modifiedTime: "2026-08-01",
        author: "Corneta",
        contentId: "guide_choose_bitrate_en",
      },
    });

    expect(metadata).toMatchObject({
      alternates: {
        canonical: "/en/guides/quality/choose-bitrate",
        languages: {
          "pt-BR": "/guides/quality/choose-bitrate",
          en: "/en/guides/quality/choose-bitrate",
          es: "/es/guides/quality/choose-bitrate",
          "x-default": "/en/guides/quality/choose-bitrate",
        },
      },
      robots: { index: true },
      other: { "corneta:content-id": "guide_choose_bitrate_en" },
      openGraph: {
        type: "article",
        locale: "en_US",
        alternateLocale: ["pt_BR", "es_ES"],
        url: "/en/guides/quality/choose-bitrate",
        images: [
          {
            url: "/images/editorial/guides/choose-bitrate.webp",
            width: 1600,
            height: 900,
            alt: "Corneta quality controls showing the bitrate field",
          },
        ],
      },
    });
  });

  it("shares the card in the page's language and drops the brand from long titles", () => {
    const longTitle =
      "Dropped frames no OBS: rede, renderização ou codificação?";
    const portuguese = buildEditorialMetadata({
      locale: "pt-BR",
      canonical: "/guides/quality/dropped-frames",
      title: longTitle,
      description: "Leia os três contadores do OBS.",
      indexable: true,
    });
    const english = buildEditorialMetadata({
      locale: "en",
      canonical: "/en/help",
      title: "Help center",
      description: "Direct answers for using Corneta.",
      indexable: false,
    });
    const spanish = buildEditorialMetadata({
      locale: "es",
      canonical: "/es/help",
      title: "Centro de ayuda",
      description: "Respuestas directas para usar Corneta.",
      indexable: false,
    });

    expect(portuguese.title).toEqual({ absolute: longTitle });
    expect(portuguese.openGraph?.images).toEqual([
      expect.objectContaining({
        url: expect.stringMatching(/\/opengraph-image$/),
        alt: expect.stringContaining("sua live"),
      }),
    ]);
    expect(english.title).toBe("Help center");
    expect(english.openGraph?.images).toEqual([
      expect.objectContaining({
        url: expect.stringMatching(/\/opengraph-image\/en$/),
        alt: expect.stringContaining("your stream"),
      }),
    ]);
    expect(spanish.openGraph?.images).toEqual([
      expect.objectContaining({
        url: expect.stringMatching(/\/opengraph-image\/es$/),
        alt: expect.stringContaining("tu stream"),
      }),
    ]);
  });
});
