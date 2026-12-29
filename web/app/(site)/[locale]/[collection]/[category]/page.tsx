import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  EditorialBreadcrumbs,
  EditorialCategorySection,
  EditorialChrome,
  EditorialEmptyState,
  EditorialHubHero,
} from "@/app/_components/editorial";
import { inReadingOrder } from "@/lib/editorial/reading-order";
import { listPublishedEditorial } from "@/lib/editorial/server";
import {
  editorialCategoryHref,
  editorialCollectionHref,
} from "@/lib/editorial/urls";
import { editorialCategoryCopy, editorialCopy } from "@/lib/editorial-copy";
import { isLocale, languagePaths, localePath } from "@/lib/i18n";
import { editorialCollectionJsonLd, jsonLdScript } from "@/lib/seo";
import {
  buildEditorialMetadata,
  categoriesForCollection,
  categoryHref,
  EditorialDocumentCards,
  editorialChromeLinks,
  isCategoryForCollection,
  isEditorialCollection,
  isPublishedEverywhere,
} from "../_shared";

type CategoryPageParams = Promise<{
  locale: string;
  collection: string;
  category: string;
}>;

function resolveParams(locale: string, collection: string, category: string) {
  if (
    !isLocale(locale) ||
    !isEditorialCollection(collection) ||
    !isCategoryForCollection(collection, category)
  ) {
    notFound();
  }
  return { locale, collection, category };
}

export async function generateMetadata({
  params,
}: {
  params: CategoryPageParams;
}): Promise<Metadata> {
  const raw = await params;
  const { locale, collection, category } = resolveParams(
    raw.locale,
    raw.collection,
    raw.category,
  );
  const documents = await listPublishedEditorial({ collection, category });
  const copy = editorialCopy(locale);
  const collectionCopy = copy.collections[collection];
  const categoryCopy = editorialCategoryCopy(locale, category);
  const title = `${categoryCopy.title} — ${collectionCopy.metaLabel}`;

  return buildEditorialMetadata({
    locale,
    canonical: editorialCategoryHref({ locale, collection, category }),
    title,
    description: `${categoryCopy.description} ${collectionCopy.categoryMetaSuffix}`,
    indexable: documents.some(
      (document) => document.frontmatter.locale === locale,
    ),
    alternates: isPublishedEverywhere(documents)
      ? languagePaths((other) =>
          editorialCategoryHref({ locale: other, collection, category }),
        )
      : undefined,
  });
}

export default async function EditorialCategoryPage({
  params,
}: {
  params: CategoryPageParams;
}) {
  const raw = await params;
  const { locale, collection, category } = resolveParams(
    raw.locale,
    raw.collection,
    raw.category,
  );
  const copy = editorialCopy(locale);
  const collectionCopy = copy.collections[collection];
  const categoryCopy = editorialCategoryCopy(locale, category);
  const categories = categoriesForCollection(collection);
  const documents = inReadingOrder(
    await listPublishedEditorial({ locale, collection, category }),
  );
  const collectionPath = editorialCollectionHref(locale, collection);
  const categoryPath = editorialCategoryHref({
    locale,
    collection,
    category,
  });
  const translations = languagePaths((other) =>
    editorialCategoryHref({ locale: other, collection, category }),
  );
  const breadcrumbData = [
    { name: "Corneta", path: localePath(locale) },
    { name: collectionCopy.label, path: collectionPath },
    { name: categoryCopy.title, path: categoryPath },
  ];

  return (
    <EditorialChrome
      locale={locale}
      current={collection}
      links={editorialChromeLinks(locale, translations)}
      navLabel={copy.chrome.navLabel}
      skipLabel={copy.chrome.skipLabel}
    >
      {documents.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(
              editorialCollectionJsonLd({
                locale,
                path: categoryPath,
                name: categoryCopy.title,
                description: categoryCopy.description,
                breadcrumbs: breadcrumbData,
                documents,
              }),
            ),
          }}
        />
      ) : null}

      <EditorialHubHero
        title={categoryCopy.title}
        description={categoryCopy.description}
        breadcrumbs={
          <EditorialBreadcrumbs
            label={copy.common.breadcrumbLabel}
            items={[
              { label: copy.chrome.home, href: localePath(locale) },
              { label: collectionCopy.label, href: collectionPath },
              { label: categoryCopy.title, current: true },
            ]}
          />
        }
        navigationLabel={copy.common.categoriesLabel}
        links={categories.map((item) => ({
          href: categoryHref(locale, collection, item),
          label: editorialCategoryCopy(locale, item).title,
          current: item === category,
        }))}
      />

      <EditorialCategorySection
        id="published-content"
        title={copy.common.articlesTitle}
        action={
          <Link href={collectionPath}>
            {copy.common.backToCollection} <span aria-hidden="true">→</span>
          </Link>
        }
      >
        {documents.length > 0 ? (
          <EditorialDocumentCards documents={documents} locale={locale} />
        ) : (
          <EditorialEmptyState
            title={collectionCopy.emptyTitle}
            description={collectionCopy.emptyDescription}
            action={
              <Link href={collectionPath}>{copy.common.backToCollection}</Link>
            }
          />
        )}
      </EditorialCategorySection>
    </EditorialChrome>
  );
}
