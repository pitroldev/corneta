import {
  Children as Nodes,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { Mascot } from "../decor";
import { cn } from "../ui";
import type { Locale } from "@/lib/i18n";
import { WordIcon } from "./word-icons";

// Each block wraps plain Markdown, so its words stay in the contents list, the search and the reading time.

type Children = { children: ReactNode };

/** Numbers each `###` inside it and ties what follows to its number. */
export const Steps = ({ children }: Children) => (
  <div className="editorial-steps">{children}</div>
);

/** The numbered list of a picture with marks. */
export const Pins = ({ children }: Children) => (
  <div className="editorial-pins">{children}</div>
);

/** Questions, each one a `###`. */
export const Faq = ({ children }: Children) => (
  <div className="editorial-faq">{children}</div>
);

/** What can go wrong: each `###` is what the person sees, and the text under it is the way out. */
export const Fixes = ({ children }: Children) => (
  <div className="editorial-faq is-fixes">{children}</div>
);

/** A list whose bold start is a number to remember. */
export const Facts = ({ children }: Children) => (
  <div className="editorial-facts">{children}</div>
);

/** A narrow picture with its text beside it. */
export const Beside = ({ children }: Children) => (
  <div className="editorial-beside">{children}</div>
);

type Part = ReactElement<Record<string, unknown> & { children?: ReactNode }>;

const parts = (node: ReactNode) =>
  Nodes.toArray(node).filter((part): part is Part => isValidElement(part));

const words = (node: ReactNode): string =>
  Nodes.toArray(node)
    .map((part) =>
      isValidElement(part) ? words((part as Part).props.children) : part,
    )
    .join("");

/**
 * From three columns on, a phone reads each row as a card and each cell says its column, unless the
 * cells are short enough to sit side by side there. The roles are written out because browsers drop
 * the ones of a table drawn as anything else.
 */
export function Table({ children }: Children) {
  const [head, ...bodies] = parts(children);
  const names = parts(parts(head?.props.children)[0]?.props.children).map(
    ({ props }) => words(props.children),
  );
  if (names.length < 3) return <table>{children}</table>;
  const longest = Math.max(
    ...bodies
      .flatMap(({ props }) => parts(props.children))
      .flatMap(({ props }) => parts(props.children).slice(1))
      .map(({ props }) => words(props.children).length),
  );
  if (longest * names.length <= 60)
    return <table className="is-narrow">{children}</table>;
  const rows = (group: Part, cell: "cell" | "columnheader") =>
    cloneElement(
      group,
      { role: "rowgroup" },
      parts(group.props.children).map((row) =>
        cloneElement(
          row,
          { role: "row" },
          parts(row.props.children).map((part, column) =>
            cell === "cell" && column > 0
              ? cloneElement(
                  part,
                  { role: cell, "data-column": names[column] },
                  <div>{part.props.children}</div>,
                )
              : cloneElement(part, { role: cell }),
          ),
        ),
      ),
    );
  return (
    <table className="is-cards" role="table">
      {rows(head!, "columnheader")}
      {bodies.map((body) => rows(body, "cell"))}
    </table>
  );
}

const NEW_WORDS: Record<Locale, { title: string; more: string; to: string }> = {
  "pt-BR": {
    title: "Palavras que aparecem aqui",
    more: "Todas as palavras da live, com desenhos",
    to: "/guides/quality/streaming-glossary",
  },
  en: {
    title: "Words you'll see here",
    more: "Every streaming word, in pictures",
    to: "/en/guides/quality/streaming-glossary",
  },
  es: {
    title: "Palabras que aparecen aquí",
    more: "Todas las palabras del stream, con dibujos",
    to: "/es/guides/quality/streaming-glossary",
  },
};

/**
 * The technical words of an article, each with its picture: `names` follows the order of the list.
 * The glossary uses it `bare`, group by group, under its own headings.
 */
export function Words({
  locale,
  names,
  bare = false,
  children,
}: Children & { locale: Locale; names?: string; bare?: boolean }) {
  const icons = (names ?? "").split(" ");
  const items = parts(parts(children)[0]?.props.children);
  if (items.length !== icons.length) {
    throw new Error(`${icons.length} word pictures for ${items.length} words`);
  }
  const { title, more, to } = NEW_WORDS[locale];
  const list = (
    <ul>
      {items.map((item, i) => (
        <li key={icons[i]} id={bare ? icons[i] : undefined}>
          <WordIcon name={icons[i]} />
          <span>{item.props.children}</span>
        </li>
      ))}
    </ul>
  );
  if (bare) return <div className="editorial-words">{list}</div>;
  return (
    <aside className="editorial-words" aria-label={title}>
      <p>{title}</p>
      {list}
      <a href={to}>{more}</a>
    </aside>
  );
}

const IN_CORNETA: Record<Locale, string> = {
  "pt-BR": "Na Corneta",
  en: "In Corneta",
  es: "En Corneta",
};

/** The way to a screen, as `Settings > OBS`; `app` names another program. */
export function Where({
  locale,
  path,
  app,
}: {
  locale: Locale;
  path?: string;
  app?: string;
}) {
  const steps = (path ?? "").split(">").map((step) => step.trim());
  return (
    <p className={cn("editorial-where", app && "is-elsewhere")}>
      <span>
        {app ? null : <Mascot />}
        {app ?? IN_CORNETA[locale]}
      </span>
      {steps.map((step) => (
        <b key={step}>{step}</b>
      ))}
    </p>
  );
}
