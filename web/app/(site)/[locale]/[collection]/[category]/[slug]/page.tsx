import { EditorialTelemetry } from "@/app/_components/editorial/editorial-telemetry";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import {
  EditorialArticleHeader,
  EditorialArticleShell,
  EditorialBody,
  EditorialBreadcrumbs,
  EditorialCallout,
  EditorialChrome,
  EditorialMeta,
  EditorialRelated,
  EditorialSources,
  EditorialToc,
  createEditorialMdxComponents,
} from "@/app/_components/editorial";
import { DesktopDownloadVariant } from "@/app/_components/desktop-download-variant";
import { cn, downloadButton } from "@/app/_components/ui";
import { DesktopInstallShare } from "@/app/_components/desktop-install-share";
import {
  linuxDownloadPagePath,
  macDownloadPagePath,
  MICROSOFT_STORE_URL,
} from "@/lib/download";
import {
  getPublishedEditorial,
  getPublishedEditorialAlternates,
  getPublishedRelated,
  getEditorialPerson,
  listPublishedEditorial,
} from "@/lib/editorial/server";
import type {
  EditorialAlternates,
  EditorialImage as EditorialImageData,
  EditorialPerson,
  PublishedEditorialDocument,
} from "@/lib/editorial/types";
import { rehypeUnbrokenWords } from "@/lib/editorial/unbroken";
import {
  editorialCategoryHref,
  editorialCollectionHref,
} from "@/lib/editorial/urls";
import {
  editorialCategoryCopy,
  editorialCopy,
  formatEditorialDate,
} from "@/lib/editorial-copy";
import { isLocale, LOCALES, localePath, translator } from "@/lib/i18n";
import { articleStaticParams } from "@/lib/editorial/static-params";
import { revisionDateTime, revisionDay } from "@/lib/editorial/revision-date";
import { editorialArticleJsonLd, jsonLdScript } from "@/lib/seo";
import { articleSocialImage } from "@/lib/social-image";
import {
  buildEditorialMetadata,
  editorialChromeLinks,
  isCategoryForCollection,
  isEditorialCollection,
} from "../../_shared";

type ArticlePageParams = Promise<{
  locale: string;
  collection: string;
  category: string;
  slug: string;
}>;

export const dynamicParams = false;

export async function generateStaticParams({
  params,
}: {
  params: { locale: string; collection: string; category: string };
}) {
  const { locale, collection, category } = params;
  if (
    !isLocale(locale) ||
    !isEditorialCollection(collection) ||
    !isCategoryForCollection(collection, category)
  ) {
    return articleStaticParams([]);
  }
  const documents = await listPublishedEditorial({
    locale,
    collection,
    category,
  });
  return articleStaticParams(
    documents.map((document) => document.frontmatter.slug),
  );
}

function resolveRoute({
  locale,
  collection,
  category,
  slug,
}: Awaited<ArticlePageParams>) {
  if (
    !isLocale(locale) ||
    !isEditorialCollection(collection) ||
    !isCategoryForCollection(collection, category) ||
    !slug
  ) {
    notFound();
  }
  return { locale, collection, category, slug };
}

function completeReciprocalAlternates(
  document: PublishedEditorialDocument,
  alternates: EditorialAlternates,
): EditorialAlternates | undefined {
  return alternates[document.frontmatter.locale] === document.href &&
    LOCALES.every((locale) => alternates[locale])
    ? alternates
    : undefined;
}

async function registeredPeople(document: PublishedEditorialDocument): Promise<{
  author: EditorialPerson;
  reviewer: EditorialPerson;
}> {
  const [author, reviewer] = await Promise.all([
    getEditorialPerson(document.frontmatter.author),
    getEditorialPerson(document.frontmatter.reviewedBy),
  ]);
  if (!author || !reviewer) {
    throw new Error(
      `Missing editorial author or reviewer for ${document.frontmatter.contentId}`,
    );
  }
  return { author, reviewer };
}

export async function generateMetadata({
  params,
}: {
  params: ArticlePageParams;
}): Promise<Metadata> {
  const route = resolveRoute(await params);
  const document = await getPublishedEditorial(route);
  if (!document) notFound();

  const [rawAlternates, { author }] = await Promise.all([
    getPublishedEditorialAlternates(document),
    registeredPeople(document),
  ]);
  const alternates = completeReciprocalAlternates(document, rawAlternates);
  const { frontmatter } = document;

  return buildEditorialMetadata({
    locale: frontmatter.locale,
    canonical: document.href,
    title: frontmatter.title,
    description: frontmatter.description,
    indexable: true,
    alternates,
    image: articleSocialImage(document),
    article: {
      publishedTime: revisionDateTime(frontmatter.publishedAt),
      modifiedTime: revisionDateTime(frontmatter.updatedAt),
      author: author.name,
      authorUrl: author.url,
      contentId: frontmatter.contentId,
    },
  });
}

function testedWithLabel(document: PublishedEditorialDocument) {
  return document.frontmatter.testedWith
    .map((item) =>
      [item.name, item.version, item.environment ? `(${item.environment})` : ""]
        .filter(Boolean)
        .join(" "),
    )
    .join(", ");
}

function imageSourceLabel(
  copy: ReturnType<typeof editorialCopy>,
  source: EditorialImageData["source"],
) {
  const labels = {
    corneta: "Corneta",
    obs: "OBS Studio",
    twitch: "Twitch",
    youtube: "YouTube",
    kick: "Kick",
    original: copy.common.sourceOriginal,
    generated: copy.common.sourceGenerated,
  } as const;
  return labels[source];
}

export default async function EditorialArticlePage({
  params,
}: {
  params: ArticlePageParams;
}) {
  const route = resolveRoute(await params);
  const document = await getPublishedEditorial(route);
  if (!document) notFound();

  const [rawAlternates, relatedDocuments, { author, reviewer }] =
    await Promise.all([
      getPublishedEditorialAlternates(document),
      getPublishedRelated(document),
      registeredPeople(document),
    ]);
  const alternates = completeReciprocalAlternates(document, rawAlternates);
  const { frontmatter, readingTime, toc } = document;
  const { locale, collection, category } = frontmatter;
  const copy = editorialCopy(locale);
  const t = translator(locale);
  const collectionCopy = copy.collections[collection];
  const categoryCopy = editorialCategoryCopy(locale, category);
  const collectionPath = editorialCollectionHref(locale, collection);
  const categoryPath = editorialCategoryHref({ locale, collection, category });
  const related = relatedDocuments.filter(
    (candidate) => candidate.frontmatter.locale === locale,
  );
  const updatedOn = revisionDay(frontmatter.updatedAt);
  const isUpdated = updatedOn > frontmatter.publishedAt;
  const sources = frontmatter.sources.flatMap((source) =>
    source.url
      ? [
          {
            href: source.url,
            title: source.title,
            checked: source.reviewedAt
              ? `${copy.common.sourceChecked} ${formatEditorialDate(locale, revisionDay(source.reviewedAt))}`
              : undefined,
          },
        ]
      : [],
  );
  const showDownload =
    (collection === "guides" &&
      (category === "multistream" || category === "comparisons")) ||
    (collection === "help" &&
      category === "getting-started" &&
      frontmatter.translationKey === "first-stream");
  const breadcrumbData = [
    { name: "Corneta", path: localePath(locale) },
    { name: collectionCopy.label, path: collectionPath },
    { name: categoryCopy.title, path: categoryPath },
    { name: frontmatter.title, path: document.href },
  ];
  const mdxComponents = createEditorialMdxComponents({
    locale,
    images: frontmatter.images,
    imagePresentation: (contentImage) => ({
      ...(contentImage.source === "corneta" &&
      contentImage.productVersion === frontmatter.productVersion
        ? {}
        : {
            source: `${copy.common.sourceLabel}: ${imageSourceLabel(copy, contentImage.source)}`,
            version: contentImage.productVersion
              ? `${copy.common.productVersion}: ${contentImage.productVersion}`
              : undefined,
          }),
      zoomLabel: copy.common.zoomLabel,
      zoomCloseLabel: copy.common.zoomCloseLabel,
      zoomInLabel: copy.common.zoomInLabel,
      zoomOutLabel: copy.common.zoomOutLabel,
      zoomFitLabel: copy.common.zoomFitLabel,
      zoomPreviousLabel: copy.common.zoomPreviousLabel,
      zoomNextLabel: copy.common.zoomNextLabel,
    }),
  });

  return (
    <EditorialChrome
      locale={locale}
      current={collection}
      links={editorialChromeLinks(locale, alternates)}
      navLabel={copy.chrome.navLabel}
      skipLabel={copy.chrome.skipLabel}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            editorialArticleJsonLd({
              document,
              breadcrumbs: breadcrumbData,
              categoryName: categoryCopy.title,
              author,
              reviewer,
            }),
          ),
        }}
      />
      <EditorialTelemetry contentId={frontmatter.contentId} />

      <div data-telemetry-content-id={frontmatter.contentId}>
        <EditorialArticleHeader
          label={`${collectionCopy.label} · ${copy.common.articleKinds[frontmatter.kind]}`}
          title={frontmatter.title}
          summary={frontmatter.summary}
          breadcrumbs={
            <EditorialBreadcrumbs
              label={copy.common.breadcrumbLabel}
              items={[
                { label: copy.chrome.home, href: localePath(locale) },
                { label: collectionCopy.label, href: collectionPath },
                { label: categoryCopy.title, href: categoryPath },
                { label: frontmatter.title, current: true },
              ]}
            />
          }
          notice={
            frontmatter.experimental ? (
              <EditorialCallout tone="warning" label="Experimental">
                <p>{copy.common.experimentalNotice}</p>
              </EditorialCallout>
            ) : undefined
          }
          meta={
            <EditorialMeta
              label={copy.common.articleDetails}
              items={[
                {
                  label: isUpdated
                    ? copy.common.updated
                    : copy.common.published,
                  value: formatEditorialDate(locale, updatedOn),
                  dateTime: updatedOn,
                },
                {
                  label: copy.common.readingTime,
                  value: readingTime.label,
                },
                {
                  label: copy.common.productVersion,
                  value: frontmatter.productVersion,
                },
                {
                  label: copy.common.testedWith,
                  value: testedWithLabel(document),
                },
                {
                  label: copy.common.author,
                  value: author.url ? (
                    <a href={author.url}>{author.name}</a>
                  ) : (
                    author.name
                  ),
                },
              ]}
            />
          }
        />

        <EditorialArticleShell
          sidebar={
            toc.length > 0 ? (
              <EditorialToc
                label={copy.common.tableOfContentsLabel}
                title={copy.common.tableOfContents}
                items={toc}
              />
            ) : undefined
          }
          after={
            sources.length > 0 || showDownload || related.length > 0 ? (
              <>
                <EditorialSources
                  title={copy.common.sourcesTitle}
                  items={sources}
                />
                {showDownload && (
                  <div
                    className={cn(
                      "flex flex-col items-start",
                      related.length > 0 && "mb-6",
                    )}
                  >
                    <DesktopDownloadVariant
                      mac={
                        <Link
                          className={downloadButton}
                          href={macDownloadPagePath(locale)}
                          data-telemetry-cta="content_download"
                        >
                          {t("hero.download.mac")}
                        </Link>
                      }
                      linux={
                        <Link
                          className={downloadButton}
                          href={linuxDownloadPagePath(locale)}
                        >
                          {t("hero.download.linux")}
                        </Link>
                      }
                    >
                      <a
                        className={downloadButton}
                        href={MICROSOFT_STORE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-telemetry-cta="content_download"
                      >
                        {t("hero.download.store")}
                      </a>
                    </DesktopDownloadVariant>
                    <Link
                      className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                      href={`${localePath(locale)}#desktop-downloads`}
                      data-telemetry-cta="content_download"
                    >
                      {copy.common.downloadOptions}
                    </Link>
                    <DesktopDownloadVariant mac={null} linux={null}>
                      <DesktopInstallShare
                        locale={locale}
                        className="items-start"
                      />
                    </DesktopDownloadVariant>
                  </div>
                )}
                <EditorialRelated
                  title={copy.common.relatedTitle}
                  items={related.map((candidate) => ({
                    href: candidate.href,
                    label: copy.common.articleKinds[candidate.frontmatter.kind],
                    title: candidate.frontmatter.title,
                    summary: candidate.frontmatter.summary,
                  }))}
                />
              </>
            ) : undefined
          }
        >
          <EditorialBody>
            <MDXRemote
              source={document.source}
              components={mdxComponents}
              options={{
                mdxOptions: {
                  remarkPlugins: [remarkGfm],
                  rehypePlugins: [rehypeSlug, rehypeUnbrokenWords],
                },
              }}
            />
          </EditorialBody>
        </EditorialArticleShell>
      </div>
    </EditorialChrome>
  );
}
