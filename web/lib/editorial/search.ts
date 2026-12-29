import type { Locale } from "../i18n";
import type { PublishedEditorialDocument } from "./types";

const SEARCH_QUERY_MAX_LENGTH = 120;

export function normalizeEditorialSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function sanitizeEditorialSearchQuery(
  value: string | string[] | undefined,
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim().slice(0, SEARCH_QUERY_MAX_LENGTH);
}

type SearchDocument = {
  frontmatter: Pick<
    PublishedEditorialDocument["frontmatter"],
    | "title"
    | "primaryQuery"
    | "summary"
    | "description"
    | "slug"
    | "collection"
    | "category"
    | "locale"
  >;
  searchText?: string;
};
export function indexText(document: PublishedEditorialDocument) {
  const titles = (toc: PublishedEditorialDocument["toc"]): string =>
    toc.map((item) => item.title + " " + titles(item.children ?? [])).join(" ");
  const body = document.source
    .replace(/<[^>]+>/g, " ")
    .replace(/\]\([^)]*\)/g, " ");
  const normalized = normalizeEditorialSearch(
    titles(document.toc) + " " + body,
  );
  return [...new Set(normalized.split(" "))].join(" ").slice(0, 3200);
}
/** Words that do not say what the question is about. */
const FILLER: Record<Locale, ReadonlySet<string>> = {
  "pt-BR": new Set(
    "a ao aos aparece aparecer as com como consigo da das de do dos e ela ele em essa esse esta estao estou eu faco faz fazer fica ficando foi isso meu meus minha minhas na nao nas no nos o os ou para pela pelo por porque pra pro preciso qual quais quando quanto que quero se sem ser seu sua ta tem tenho um uma vou".split(
      " ",
    ),
  ),
  en: new Set(
    "a am an and any are at be by can d do does doesn don for from get has have how i im in is isn it its keep keeps ll m my need no not of on or re s show shows so t that the there this to ve want was what when where which why will with won you your".split(
      " ",
    ),
  ),
  es: new Set(
    "a al aparece como con de del el ella en es esta estan estoy hacer hago la las lo los me mi mis necesito no o para pero por porque puedo que quiero sale se ser si sin son su sus tengo un una y ya yo".split(
      " ",
    ),
  ),
};

interface SearchFields {
  title: string;
  primaryQuery: string;
  /** Every word of the article, worth more where the reader sees it first. */
  words: ReadonlyMap<string, number>;
}

const searchFields = new WeakMap<SearchDocument, SearchFields>();

function fieldsFor(document: SearchDocument): SearchFields {
  const cached = searchFields.get(document);
  if (cached) return cached;
  const { frontmatter } = document;
  const title = normalizeEditorialSearch(frontmatter.title);
  const primaryQuery = normalizeEditorialSearch(frontmatter.primaryQuery);
  const words = new Map<string, number>();
  for (const [text, worth] of [
    [title, 12],
    [primaryQuery, 8],
    [`${frontmatter.summary} ${frontmatter.description}`, 4],
    [
      `${frontmatter.collection} ${frontmatter.category} ${frontmatter.slug}`,
      2,
    ],
    [document.searchText ?? "", 1],
  ] as const)
    for (const word of new Set(normalizeEditorialSearch(text).split(" ")))
      if (word) words.set(word, (words.get(word) ?? 0) + worth);
  const fields = { title, primaryQuery, words };
  searchFields.set(document, fields);
  return fields;
}

/** From 1, the same word, to 0: "travando" is close to "trava", and "cel" may become "celular". */
function likeness(word: string, asked: string): number {
  if (word === asked) return 1;
  const shorter = Math.min(word.length, asked.length);
  let same = 0;
  while (same < shorter && word[same] === asked[same]) same += 1;
  if (same >= Math.max(4, shorter - (shorter > 7 ? 2 : 1))) return 0.8;
  return same > 1 && same === asked.length ? 0.4 : 0;
}

/** The question as it was written, found whole in the title: "mac" is not in "macros". */
function phraseScore({ title, primaryQuery }: SearchFields, phrase: string) {
  const at = ` ${title} `.indexOf(` ${phrase} `);
  let score = ` ${primaryQuery} `.includes(` ${phrase} `) ? 35 : 0;
  if (title === phrase) score += 100;
  else if (at === 0) score += 70;
  else if (at > 0) score += 50;
  return score;
}

/** An article appears when it answers this much of what the best one does, or is worth this much of it. */
const COVERS = 0.6;
const WORTH = 0.5;

/**
 * People write whole sentences, in words that no article uses. A word counts for as much as it is rare,
 * and one that is in no article is left out instead of emptying the list.
 */
export function searchPublishedEditorial<T extends SearchDocument>(
  documents: readonly T[],
  query: string,
): T[] {
  const phrase = normalizeEditorialSearch(query);
  if (!phrase || documents.length === 0) return [];
  const filler = FILLER[documents[0].frontmatter.locale];
  const all = [...new Set(phrase.split(" "))];
  const telling = all.filter((word) => !filler.has(word));

  const answers = (telling.length > 0 ? telling : all)
    .map((asked) => {
      const found = documents.map((document) => {
        let like = 0;
        let worth = 0;
        for (const [word, value] of fieldsFor(document).words) {
          const now = likeness(word, asked);
          like = Math.max(like, now);
          worth = Math.max(worth, now * value);
        }
        return { like, worth };
      });
      const having = found.filter(({ like }) => like > 0).length;
      return { found, rarity: Math.log(1 + documents.length / having) };
    })
    .filter(({ rarity }) => Number.isFinite(rarity));
  const most = answers.reduce((sum, { rarity }) => sum + rarity, 0);
  if (most === 0) return [];

  const scored = documents.map((document, index) => {
    let covered = 0;
    let score = 0;
    for (const { found, rarity } of answers) {
      covered += (rarity * found[index].like) / most;
      score += rarity * found[index].worth;
    }
    return {
      document,
      covered,
      score: covered * score + phraseScore(fieldsFor(document), phrase),
    };
  });
  const covers = Math.max(...scored.map(({ covered }) => covered)) * COVERS;
  const worth = Math.max(...scored.map(({ score }) => score)) * WORTH;

  return scored
    .filter(({ covered, score }) => covered >= covers || score >= worth)
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.document.frontmatter.title.localeCompare(
          right.document.frontmatter.title,
          left.document.frontmatter.locale,
        ),
    )
    .map((item) => item.document);
}
