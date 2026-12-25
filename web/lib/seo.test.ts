import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublishedEditorialDocument } from "./editorial/types";
import { LOCALES, localePath } from "./i18n";
import { editorialArticleJsonLd, homeJsonLd } from "./seo";
import { siteUrl } from "./site";

describe("download structured data", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    undefined,
    "#download",
    "https://example.com/obsolete-installer.exe",
    "https://github.com/pitroldev/corneta/releases/download/v0.1.0/Corneta_0.1.0_x64-setup.exe",
  ])(
    "ignores the obsolete download setting %s in every locale",
    async (legacyUrl) => {
      vi.stubEnv("NEXT_PUBLIC_PRIMARY_CTA_URL", legacyUrl);
      vi.resetModules();
      const { homeJsonLd } = await import("./seo");
      for (const locale of LOCALES) {
        const downloadUrl = new URL(
          localePath(locale) + "#desktop-downloads",
          siteUrl,
        ).toString();
        const application = homeJsonLd(locale)["@graph"].find(
          (node) => node["@type"] === "SoftwareApplication",
        );
        expect(application).toMatchObject({
          operatingSystem: "Windows 10, Windows 11, macOS 14 or later, Linux",
          downloadUrl,
          offers: { url: downloadUrl },
        });
        expect(application).not.toHaveProperty("softwareVersion");
      }
    },
  );
});

describe("video structured data", () => {
  it("dates the upload with a time and a time zone in every locale", () => {
    for (const locale of LOCALES) {
      const video = homeJsonLd(locale)["@graph"].find(
        (node) => node["@type"] === "VideoObject",
      );
      expect(video).toHaveProperty(
        "uploadDate",
        expect.stringMatching(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/,
        ),
      );
    }
  });

  it("declares the spoken language, which is English on the Spanish page", () => {
    const spoken = LOCALES.map(
      (locale) =>
        homeJsonLd(locale)["@graph"].find(
          (node) => node["@type"] === "VideoObject",
        ) as { inLanguage?: string } | undefined,
    ).map((video) => video?.inLanguage);
    expect(spoken).toEqual(["pt-BR", "en", "en"]);
  });
});

describe("editorial structured data", () => {
  it("assigns factual review to WebPage according to the reviewedBy domain", () => {
    const document = {
      href: "/guides/quality/choose-bitrate",
      frontmatter: {
        kind: "guide",
        title: "Como escolher o bitrate",
        description: "Fluxo testado para escolher um bitrate estável.",
        locale: "pt-BR",
        publishedAt: "2026-08-01",
        updatedAt: "2026-08-03T18:05",
        sources: [],
      },
    } as unknown as PublishedEditorialDocument;

    const data = editorialArticleJsonLd({
      document,
      categoryName: "Qualidade",
      breadcrumbs: [
        { name: "Guias", path: "/guides" },
        { name: "Qualidade", path: "/guides/quality" },
      ],
      author: {
        type: "person",
        name: "Petro Cardoso",
        role: "Criador e mantenedor da Corneta",
        url: "https://github.com/pitroldev",
      },
      reviewer: {
        type: "person",
        name: "Petro Cardoso",
        role: "Criador e mantenedor da Corneta",
        url: "https://github.com/pitroldev",
      },
    });
    const graph = data["@graph"] as Array<Record<string, unknown>>;
    const article = graph.find((node) => node["@type"] === "TechArticle");
    const webPage = graph.find((node) => node["@type"] === "WebPage");
    const breadcrumbs = graph.find(
      (node) => node["@type"] === "BreadcrumbList",
    );

    expect(article).toMatchObject({
      "@type": "TechArticle",
      headline: "Como escolher o bitrate",
      datePublished: "2026-08-01T00:00:00-03:00",
      dateModified: "2026-08-03T18:05:00-03:00",
      author: {
        "@type": "Person",
        name: "Petro Cardoso",
        url: "https://github.com/pitroldev",
      },
    });
    expect(article).toHaveProperty("image", {
      "@type": "ImageObject",
      url: expect.stringMatching(
        /\/opengraph-image\/guides\/quality\/choose-bitrate$/,
      ),
      width: 1200,
      height: 630,
    });
    expect(article).not.toHaveProperty("reviewedBy");
    expect(webPage).toMatchObject({
      reviewedBy: {
        "@type": "Person",
        name: "Petro Cardoso",
        url: "https://github.com/pitroldev",
      },
    });
    expect(breadcrumbs).toMatchObject({
      itemListElement: [
        {
          position: 1,
          name: "Guias",
          item: expect.stringMatching(/\/guides$/),
        },
        {
          position: 2,
          name: "Qualidade",
          item: expect.stringMatching(/\/guides\/quality$/),
        },
      ],
    });

    const comparison = {
      ...document,
      frontmatter: { ...document.frontmatter, kind: "comparison" },
    } as PublishedEditorialDocument;
    const comparisonData = editorialArticleJsonLd({
      document: comparison,
      categoryName: "Comparações",
      breadcrumbs: [],
      author: {
        type: "person",
        name: "Petro Cardoso",
        role: "Criador e mantenedor da Corneta",
        url: "https://github.com/pitroldev",
      },
      reviewer: {
        type: "person",
        name: "Petro Cardoso",
        role: "Criador e mantenedor da Corneta",
        url: "https://github.com/pitroldev",
      },
    });
    expect(comparisonData["@graph"]).toEqual(
      expect.arrayContaining([expect.objectContaining({ "@type": "Article" })]),
    );
  });
});
