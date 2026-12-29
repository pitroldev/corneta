import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  EditorialBreadcrumbs,
  EditorialCard,
  EditorialChrome,
  EditorialHubHero,
  EditorialSearchBox,
  EditorialTopic,
  EditorialTopics,
} from "@/app/_components/editorial";
import { Drawing } from "@/app/_components/editorial/drawings";
import { inReadingOrder } from "@/lib/editorial/reading-order";
import { listPublishedEditorial } from "@/lib/editorial/server";
import {
  editorialCollectionHref,
  editorialSearchHref,
} from "@/lib/editorial/urls";
import { editorialCategoryCopy, editorialCopy } from "@/lib/editorial-copy";
import { isLocale, languagePaths, localePath } from "@/lib/i18n";
import { editorialCollectionJsonLd, jsonLdScript } from "@/lib/seo";
import {
  buildEditorialMetadata,
  categoriesForCollection,
  categoryHref,
  editorialChromeLinks,
  isEditorialCollection,
  isPublishedEverywhere,
} from "./_shared";

type CollectionPageParams = Promise<{
  locale: string;
  collection: string;
}>;

/** What the opening article of each page is about, in one drawing. */
const OPENING_DRAWING = { help: "obs-path", guides: "same-live-everywhere" };

function resolveParams(locale: string, collection: string) {
  if (!isLocale(locale) || !isEditorialCollection(collection)) notFound();
  return { locale, collection };
}

export async function generateMetadata({
  params,
}: {
  params: CollectionPageParams;
}): Promise<Metadata> {
  const raw = await params;
  const { locale, collection } = resolveParams(raw.locale, raw.collection);
  const documents = await listPublishedEditorial({ collection });
  const copy = editorialCopy(locale);
  const collectionCopy = copy.collections[collection];

  return buildEditorialMetadata({
    locale,
    canonical: editorialCollectionHref(locale, collection),
    title: collectionCopy.metaTitle,
    description: collectionCopy.description,
    indexable: documents.some(
      (document) => document.frontmatter.locale === locale,
    ),
    alternates: isPublishedEverywhere(documents)
      ? languagePaths((other) => editorialCollectionHref(other, collection))
      : undefined,
  });
}

export default async function EditorialCollectionPage({
  params,
}: {
  params: CollectionPageParams;
}) {
  const raw = await params;
  const { locale, collection } = resolveParams(raw.locale, raw.collection);
  const copy = editorialCopy(locale);
  const collectionCopy = copy.collections[collection];
  const categories = categoriesForCollection(collection);
  const documents = inReadingOrder(
    await listPublishedEditorial({ locale, collection }),
  );
  const [opening] = documents;
  const ctaId =
    collection === "help" ? "content_open_help" : "content_open_guide";
  const collectionPath = editorialCollectionHref(locale, collection);
  const translations = languagePaths((other) =>
    editorialCollectionHref(other, collection),
  );
  const breadcrumbData = [
    { name: "Corneta", path: localePath(locale) },
    { name: collectionCopy.label, path: collectionPath },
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
                path: collectionPath,
                name: collectionCopy.label,
                description: collectionCopy.description,
                breadcrumbs: breadcrumbData,
                documents,
              }),
            ),
          }}
        />
      ) : null}

      <EditorialHubHero
        title={collectionCopy.title}
        description={collectionCopy.description}
        breadcrumbs={
          <EditorialBreadcrumbs
            label={copy.common.breadcrumbLabel}
            items={[
              { label: copy.chrome.home, href: localePath(locale) },
              { label: collectionCopy.label, current: true },
            ]}
          />
        }
        search={
          <EditorialSearchBox
            action={editorialSearchHref(locale)}
            label={copy.search.inputLabel}
            placeholder={copy.search.placeholder}
            submit={copy.search.submit}
          />
        }
      />

      {opening ? (
        <EditorialTopics
          title={copy.common.categoriesLabel}
          opening={
            <EditorialCard
              featured
              headingAs="h2"
              label={copy.common.startLabel}
              title={opening.frontmatter.title}
              summary={opening.frontmatter.summary}
              href={opening.href}
              ctaLabel={copy.common.readArticle}
              ctaId={ctaId}
              meta={opening.readingTime.label}
              picture={
                <Drawing name={OPENING_DRAWING[collection]} locale={locale} />
              }
            />
          }
        >
          {categories.map((category) => {
            const { title, description } = editorialCategoryCopy(
              locale,
              category,
            );
            const articles = documents
              .filter((document) => document.frontmatter.category === category)
              .map(({ href, frontmatter }) => ({
                href,
                title: frontmatter.title,
              }));
            return articles.length > 0 ? (
              <EditorialTopic
                key={category}
                category={category}
                href={categoryHref(locale, collection, category)}
                title={title}
                description={description}
                articles={articles}
                ctaId={ctaId}
              />
            ) : null;
          })}
        </EditorialTopics>
      ) : null}
    </EditorialChrome>
  );
}
