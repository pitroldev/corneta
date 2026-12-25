import type { MetadataRoute } from "next";
import { CONTENT_UPDATED_ISO } from "../lib/content";
import {
  LEGAL_UPDATED_ISO,
  TERMS_UPDATED_ISO,
  legalAlternates,
  legalHref,
} from "../lib/legal";
import { languagePaths, LOCALES, localePath } from "../lib/i18n";
import { siteUrl } from "../lib/site";
import {
  getPublishedEditorialAlternates,
  listPublishedEditorial,
} from "../lib/editorial/server";
import {
  editorialCategoryHref,
  editorialCollectionHref,
} from "../lib/editorial/urls";
import { revisionDay } from "../lib/editorial/revision-date";
import type {
  EditorialCollection,
  EditorialLocale,
  PublishedEditorialDocument,
} from "../lib/editorial/types";

// Include indexable HTML pages only, using content revision dates.

const at = (iso: string) => new Date(`${revisionDay(iso)}T00:00:00Z`);
const abs = (path: string) => new URL(path, siteUrl).toString();

function absolutePaths<T extends Record<string, string>>(paths: T): T {
  return Object.fromEntries(
    Object.entries(paths).map(([language, path]) => [language, abs(path)]),
  ) as T;
}

function editorialLanguages(paths: Partial<Record<EditorialLocale, string>>) {
  if (!LOCALES.every((locale) => paths[locale])) return undefined;
  const complete = paths as Record<EditorialLocale, string>;
  return {
    languages: absolutePaths({ ...complete, "x-default": complete.en }),
  };
}

function latestUpdate(documents: readonly PublishedEditorialDocument[]) {
  return at(
    documents.reduce(
      (latest, document) =>
        document.frontmatter.updatedAt > latest
          ? document.frontmatter.updatedAt
          : latest,
      documents[0].frontmatter.updatedAt,
    ),
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const legal = {
    privacy: at(LEGAL_UPDATED_ISO),
    terms: at(TERMS_UPDATED_ISO),
  };
  const editorial = await listPublishedEditorial();

  // Emit reciprocal alternates only for complete published translation sets.
  const home = at(CONTENT_UPDATED_ISO);
  const languages = absolutePaths({
    ...languagePaths(localePath),
    "x-default": "/",
  });

  const groupedCollections = new Map<
    EditorialCollection,
    Map<EditorialLocale, PublishedEditorialDocument[]>
  >();
  const groupedCategories = new Map<
    string,
    Map<EditorialLocale, PublishedEditorialDocument[]>
  >();

  for (const document of editorial) {
    const { locale, collection, category } = document.frontmatter;
    const perLocale = groupedCollections.get(collection) ?? new Map();
    perLocale.set(locale, [...(perLocale.get(locale) ?? []), document]);
    groupedCollections.set(collection, perLocale);

    const categoryKey = `${collection}/${category}`;
    const categoryLocales = groupedCategories.get(categoryKey) ?? new Map();
    categoryLocales.set(locale, [
      ...(categoryLocales.get(locale) ?? []),
      document,
    ]);
    groupedCategories.set(categoryKey, categoryLocales);
  }

  const editorialHubs: MetadataRoute.Sitemap = [];
  for (const [collection, perLocale] of groupedCollections) {
    const paths: Partial<Record<EditorialLocale, string>> = {};
    for (const locale of perLocale.keys()) {
      paths[locale] = editorialCollectionHref(locale, collection);
    }
    const alternates = editorialLanguages(paths);
    for (const [locale, documents] of perLocale) {
      editorialHubs.push({
        url: abs(editorialCollectionHref(locale, collection)),
        lastModified: latestUpdate(documents),
        changeFrequency: "weekly",
        priority: 0.8,
        ...(alternates ? { alternates } : {}),
      });
    }
  }

  const editorialCategories: MetadataRoute.Sitemap = [];
  for (const [key, perLocale] of groupedCategories) {
    const [collection, category] = key.split("/") as [
      EditorialCollection,
      PublishedEditorialDocument["frontmatter"]["category"],
    ];
    const paths: Partial<Record<EditorialLocale, string>> = {};
    for (const locale of perLocale.keys()) {
      paths[locale] = editorialCategoryHref({
        locale,
        collection,
        category,
      });
    }
    const alternates = editorialLanguages(paths);
    for (const [locale, documents] of perLocale) {
      editorialCategories.push({
        url: abs(editorialCategoryHref({ locale, collection, category })),
        lastModified: latestUpdate(documents),
        changeFrequency: "weekly",
        priority: 0.7,
        ...(alternates ? { alternates } : {}),
      });
    }
  }

  const editorialArticles: MetadataRoute.Sitemap = await Promise.all(
    editorial.map(async (document) => {
      const paths = await getPublishedEditorialAlternates(document);
      const alternates = editorialLanguages(paths);
      return {
        url: abs(document.href),
        lastModified: at(document.frontmatter.updatedAt),
        changeFrequency: "monthly" as const,
        priority: 0.65,
        ...(alternates ? { alternates } : {}),
      };
    }),
  );

  return [
    ...LOCALES.map((locale) => ({
      url: abs(localePath(locale)),
      lastModified: home,
      changeFrequency: "weekly" as const,
      priority: locale === "pt-BR" ? 1 : 0.9,
      alternates: { languages },
    })),
    ...(["privacy", "terms"] as const).flatMap((doc) => {
      const alternates = { languages: absolutePaths(legalAlternates(doc)) };
      return LOCALES.map((locale) => ({
        url: abs(legalHref(locale, doc)),
        lastModified: legal[doc],
        changeFrequency: "yearly" as const,
        priority: 0.3,
        alternates,
      }));
    }),
    ...editorialHubs,
    ...editorialCategories,
    ...editorialArticles,
  ];
}
