import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Search } from "lucide-react";
import {
  EditorialBreadcrumbs,
  EditorialChrome,
} from "@/app/_components/editorial";
import { listPublishedEditorial } from "@/lib/editorial/server";
import {
  sanitizeEditorialSearchQuery,
  indexText,
} from "@/lib/editorial/search";
import { editorialSearchHref } from "@/lib/editorial/urls";
import { revisionDay } from "@/lib/editorial/revision-date";
import { SearchPanel } from "@/app/_components/editorial/search-panel";
import { editorialCopy, formatEditorialDate } from "@/lib/editorial-copy";
import { isLocale, localePath } from "@/lib/i18n";
import {
  buildEditorialMetadata,
  editorialChromeLinks,
  otherLocale,
} from "../[collection]/_shared";

type SearchPageParams = Promise<{ locale: string }>;
type SearchPageSearchParams = Promise<{
  q?: string | string[];
  section?: string;
}>;

function resolveLocale(value: string) {
  if (!isLocale(value)) notFound();
  return value;
}

export async function generateMetadata({
  params,
}: {
  params: SearchPageParams;
}): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const copy = editorialCopy(locale);
  const canonical = editorialSearchHref(locale);

  return buildEditorialMetadata({
    locale,
    canonical,
    title: copy.search.label,
    description: copy.search.description,
    indexable: false,
    alternates: {
      "pt-BR": editorialSearchHref("pt-BR"),
      en: editorialSearchHref("en"),
    },
  });
}

export default async function EditorialSearchPage({
  params,
  searchParams,
}: {
  params: SearchPageParams;
  searchParams: SearchPageSearchParams;
}) {
  const locale = resolveLocale((await params).locale);
  const query = sanitizeEditorialSearchQuery((await searchParams).q);
  const copy = editorialCopy(locale);
  const searchPath = editorialSearchHref(locale);
  const otherSearchPath = editorialSearchHref(otherLocale(locale));
  const documents = await listPublishedEditorial({ locale });
  const { section } = await searchParams;
  const filter = section === "help" || section === "guides" ? section : "all";
  const entries = documents.map((document) => {
    const { frontmatter: f, href, readingTime } = document;
    const date = revisionDay(f.updatedAt);
    const {
      title,
      summary,
      primaryQuery,
      description,
      category,
      slug,
      collection,
    } = f;
    return {
      href,
      date,
      dateLabel: formatEditorialDate(locale, date),
      label: copy.common.articleKinds[f.kind],
      duration: readingTime.label,
      searchText: document.searchText ?? indexText(document),
      frontmatter: {
        title,
        summary,
        primaryQuery,
        description,
        category,
        slug,
        collection,
        locale,
      },
    };
  });
  const filters = new URLSearchParams();
  if (query) filters.set("q", query);
  if (filter !== "all") filters.set("section", filter);
  const languageHref =
    otherSearchPath + (filters.size ? "?" + filters.toString() : "");
  return (
    <EditorialChrome
      locale={locale}
      current="search"
      links={editorialChromeLinks(locale, languageHref)}
      navLabel={copy.chrome.navLabel}
      skipLabel={copy.chrome.skipLabel}
    >
      <SearchPanel
        initial={query}
        filter={filter}
        searchPath={searchPath}
        documents={entries}
        labels={{
          all: copy.search.all,
          help: copy.chrome.help,
          guides: copy.chrome.guides,
        }}
        read={copy.common.readArticle}
        icon={<Search aria-hidden="true" />}
        copy={copy.search}
      >
        <EditorialBreadcrumbs
          label={copy.common.breadcrumbLabel}
          items={[
            { label: copy.chrome.home, href: localePath(locale) },
            { label: copy.search.label, current: true },
          ]}
        />

        <div className="editorial-search-hero__copy">
          <p>{copy.search.label}</p>
          <h1>{copy.search.title}</h1>
          <span>{copy.search.description}</span>
        </div>
      </SearchPanel>
    </EditorialChrome>
  );
}
