import {
  EditorialCard,
  EditorialCardGrid,
  type EditorialChromeLinks,
} from "@/app/_components/editorial";
import { GUIDE_CATEGORIES, HELP_CATEGORIES } from "@/lib/editorial/constants";
import type {
  EditorialAlternates,
  EditorialCategory,
  EditorialCollection,
  PublishedEditorialDocument,
} from "@/lib/editorial/types";
import {
  editorialCategoryHref,
  editorialCollectionHref,
  editorialSearchHref,
} from "@/lib/editorial/urls";
import { revisionDay } from "@/lib/editorial/revision-date";
import { editorialCopy, formatEditorialDate } from "@/lib/editorial-copy";
import {
  LOCALE_LABEL,
  LOCALES,
  localePath,
  translator,
  type Locale,
} from "@/lib/i18n";

export {
  buildEditorialMetadata,
  completeLanguageAlternates,
  metadataRobots,
} from "./_metadata";

export function isEditorialCollection(
  value: string,
): value is EditorialCollection {
  return value === "help" || value === "guides";
}

export function categoriesForCollection(
  collection: EditorialCollection,
): readonly EditorialCategory[] {
  return (
    collection === "help" ? HELP_CATEGORIES : GUIDE_CATEGORIES
  ) as readonly EditorialCategory[];
}

export function isCategoryForCollection(
  collection: EditorialCollection,
  value: string,
): value is EditorialCategory {
  return categoriesForCollection(collection).some(
    (category) => category === value,
  );
}

/** Whether a hub has something published in every language. */
export function isPublishedEverywhere(
  documents: readonly PublishedEditorialDocument[],
) {
  return LOCALES.every((locale) =>
    documents.some((document) => document.frontmatter.locale === locale),
  );
}

export function editorialChromeLinks(
  locale: Locale,
  translations: EditorialAlternates = {},
): EditorialChromeLinks {
  const copy = editorialCopy(locale);

  return {
    home: {
      href: localePath(locale),
      label: copy.chrome.home,
      ariaLabel: "Corneta",
    },
    help: {
      href: editorialCollectionHref(locale, "help"),
      label: copy.chrome.help,
      ctaId: "content_open_help",
    },
    guides: {
      href: editorialCollectionHref(locale, "guides"),
      label: copy.chrome.guides,
      ctaId: "content_open_guide",
    },
    search: {
      href: editorialSearchHref(locale),
      label: copy.chrome.search,
    },
    // The home section offers the build for the visitor's system, or a link to share on phones.
    download: {
      href: `${localePath(locale)}#download`,
      label: translator(locale)("hero.header.download"),
    },
    languages: LOCALES.flatMap((other) => {
      const href = translations[other];
      return href && other !== locale
        ? [{ href, label: LOCALE_LABEL[other], locale: other }]
        : [];
    }),
  };
}

export function EditorialDocumentCards({
  documents,
  locale,
}: {
  documents: readonly PublishedEditorialDocument[];
  locale: Locale;
}) {
  const copy = editorialCopy(locale);

  return (
    <EditorialCardGrid>
      {documents.map((document, index) => {
        const { frontmatter, href, readingTime } = document;
        return (
          <EditorialCard
            key={frontmatter.contentId}
            href={href}
            title={frontmatter.title}
            summary={frontmatter.summary}
            label={copy.common.articleKinds[frontmatter.kind]}
            ctaLabel={copy.common.readArticle}
            ctaId={
              frontmatter.collection === "help"
                ? "content_open_help"
                : "content_open_guide"
            }
            featured={index === 0}
            headingAs="h3"
            meta={
              <>
                <time dateTime={revisionDay(frontmatter.updatedAt)}>
                  {formatEditorialDate(
                    locale,
                    revisionDay(frontmatter.updatedAt),
                  )}
                </time>
                {" · "}
                <span>{readingTime.label}</span>
              </>
            }
          />
        );
      })}
    </EditorialCardGrid>
  );
}

export function categoryHref(
  locale: Locale,
  collection: EditorialCollection,
  category: EditorialCategory,
) {
  return editorialCategoryHref({ locale, collection, category });
}
