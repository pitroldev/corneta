"use client";
import {
  useState,
  useEffect,
  useDeferredValue,
  useMemo,
  type ReactNode,
} from "react";
import {
  searchPublishedEditorial,
  sanitizeEditorialSearchQuery,
} from "@/lib/editorial/search";
import type { PublishedEditorialDocument } from "@/lib/editorial/types";
import type { editorialCopy } from "@/lib/editorial-copy";
import { EditorialCard, EditorialCardGrid } from "./cards";
type Entry = {
  href: string;
  date: string;
  dateLabel: string;
  label: string;
  duration: string;
  searchText: string;
  frontmatter: Pick<
    PublishedEditorialDocument["frontmatter"],
    | "title"
    | "summary"
    | "description"
    | "primaryQuery"
    | "locale"
    | "category"
    | "collection"
    | "slug"
  >;
};
export function SearchPanel({
  children,
  initial,
  filter,
  searchPath,
  documents,
  labels,
  read,
  icon,
  copy,
}: {
  children: ReactNode;
  initial: string;
  filter: string;
  searchPath: string;
  documents: Entry[];
  labels: Record<string, string>;
  read: string;
  icon: ReactNode;
  copy: ReturnType<typeof editorialCopy>["search"];
}) {
  const [text, setText] = useState(initial),
    [section, setSection] = useState(filter);
  const clean = sanitizeEditorialSearchQuery(text);
  const query = useDeferredValue(clean);
  const [announcement, announce] = useState("");
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search);
      setText(sanitizeEditorialSearchQuery(params.get("q") ?? ""));
      const choice = params.get("section");
      setSection(choice === "help" || choice === "guides" ? choice : "all");
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (clean) url.searchParams.set("q", clean);
    else url.searchParams.delete("q");
    if (section === "all") url.searchParams.delete("section");
    else url.searchParams.set("section", section);
    if (url.href !== window.location.href)
      window.history.replaceState(null, "", url);
  }, [clean, section]);

  const results = useMemo(() => {
    const visible = documents.filter(
      (d) => section === "all" || d.frontmatter.collection === section,
    );
    return query
      ? searchPublishedEditorial(visible, query)
      : section === "all"
        ? []
        : visible;
  }, [query, section, documents]);
  const resultNoun =
    results.length === 1 ? copy.resultSingular : copy.resultPlural;
  useEffect(() => {
    const timer = setTimeout(
      () =>
        announce(
          query || section !== "all" ? results.length + " " + resultNoun : "",
        ),
      300,
    );
    return () => clearTimeout(timer);
  }, [query, section, resultNoun, results.length]);
  return (
    <>
      <section className="editorial-search-hero">
        <div className="editorial-search-hero__inner">
          {children}
          <form
            className="editorial-search-form"
            action={searchPath}
            method="get"
            role="search"
          >
            <label htmlFor="editorial-search-query">{copy.inputLabel}</label>
            <div className="editorial-search-form__control">
              {icon}
              <input
                id="editorial-search-query"
                type="search"
                name="q"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={copy.placeholder}
                maxLength={120}
                enterKeyHint="search"
              />
              <button type="submit">{copy.submit}</button>
            </div>
            <fieldset className="mt-4 flex flex-wrap gap-2">
              <legend className="sr-only">{copy.inputLabel}</legend>
              {Object.entries(labels).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 bg-ink px-3 font-bold text-cream has-checked:bg-brass has-checked:text-ink"
                >
                  <input
                    type="radio"
                    className="size-4 accent-current"
                    name="section"
                    value={key}
                    checked={section === key}
                    onChange={() => setSection(key)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </form>
        </div>
      </section>

      <span className="sr-only" role="status" aria-atomic="true">
        {announcement}
      </span>
      <section
        className="editorial-search-results"
        aria-busy={query !== clean}
        aria-labelledby="editorial-search-results-title"
      >
        {query || section !== "all" ? (
          <header className="editorial-search-results__header">
            <p>{copy.label}</p>
            <h2 id="editorial-search-results-title">
              {results.length} {resultNoun} {query ? copy.forQuery : ""}{" "}
              {query && <span>“{query}”</span>}
            </h2>
          </header>
        ) : null}

        {results.length > 0 ? (
          <EditorialCardGrid>
            {results.map((entry, i) => (
              <EditorialCard
                key={entry.href}
                href={entry.href}
                title={entry.frontmatter.title}
                summary={entry.frontmatter.summary}
                featured={i === 0}
                label={entry.label}
                ctaLabel={read}
                ctaId={
                  entry.frontmatter.collection === "help"
                    ? "content_open_help"
                    : "content_open_guide"
                }
                meta={
                  <>
                    <time dateTime={entry.date}>{entry.dateLabel}</time>
                    {" · "}
                    {entry.duration}
                  </>
                }
              />
            ))}
          </EditorialCardGrid>
        ) : (
          <div className="editorial-search-results__empty">
            <h2
              id={
                query || section !== "all"
                  ? undefined
                  : "editorial-search-results-title"
              }
            >
              {query ? copy.noResultsTitle : copy.emptyTitle}
            </h2>
            <p>{query ? copy.noResultsDescription : copy.emptyDescription}</p>
            <ul className="mt-6 flex flex-wrap gap-4 font-bold underline underline-offset-4">
              {copy.topics.map((topic) => (
                <li key={topic}>
                  <a
                    href={
                      searchPath +
                      "?q=" +
                      encodeURIComponent(topic) +
                      "&section=" +
                      section
                    }
                  >
                    {topic}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
