import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ALERT_KIND_META, alertDetail } from "../src/lib/alertText";
import { buildI18n } from "../src/lib/i18n/core";
import { deck as deckEn } from "../src/lib/i18n/deck-en";
import { deck as deckEs } from "../src/lib/i18n/deck-es";
import { deck as deckPt } from "../src/lib/i18n/deck-pt";
import { en } from "../src/lib/i18n/en";
import { es } from "../src/lib/i18n/es";
import { pt, type Dict } from "../src/lib/i18n/pt";
import { shared as sharedEn } from "../src/lib/i18n/shared-en";
import { shared as sharedEs } from "../src/lib/i18n/shared-es";
import { shared as sharedPt } from "../src/lib/i18n/shared-pt";
import { markFeedback } from "../src/lib/markMoment";
import type { AlertKind, PlatformMark } from "../src/lib/types";

const repo = fileURLToPath(new URL("..", import.meta.url));
const nameOf = (path: string) => relative(repo, path).replace(/\\/g, "/");

/** Texts the PC alone asks for, in files that come along with something the phone uses. */
const PC_ONLY: { file: string; why: string }[] = [
  { file: "src/platforms/", why: "chat settings and what goes wrong in them" },
  { file: "src/lib/platforms.ts", why: "notes of the destination catalog" },
  { file: "src/lib/validation.ts", why: "errors of the destination form" },
];

const every = Object.keys(pt);
const carried: object = { ...deckPt, ...sharedPt };

/** A module of ours, or null for packages, styles and other files without texts. */
function resolve(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const base = join(dirname(from), specifier);
  const found = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => base + end)
    .find((path) => /\.tsx?$/.test(path) && existsSync(path));
  if (!found && !/\.\w+(\?\w+)?$/.test(specifier))
    throw new Error(`${nameOf(from)} imports ${specifier}, which is not there`);
  return found ?? null;
}

/** Every text a module may ask for, plurals and texts chosen by a value included. */
function textsOf(node: ts.Node): string[] {
  if (ts.isStringLiteralLike(node))
    return every.filter((key) =>
      [node.text, node.text + ".one", node.text + ".other"].includes(key),
    );
  if (ts.isTemplateExpression(node)) {
    const parts = [node.head, ...node.templateSpans.map((s) => s.literal)];
    if (!/^[a-z]\w*\./.test(node.head.text)) return [];
    const like = parts
      .map((part) => part.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\w+");
    return every.filter((key) => new RegExp(`^${like}(\\.\\w+)?$`).test(key));
  }
  return [];
}

/** Follows the imports of a page: its modules, each with the texts it may ask for. */
function follow(entry: string): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const queue = [join(repo, entry)];
  for (let path = queue.pop(); path; path = queue.pop()) {
    const name = nameOf(path);
    if (found.has(name) || /\/i18n\/(\w+-)?(pt|en|es)\.ts$/.test(name))
      continue;
    const texts: string[] = [];
    found.set(name, texts);
    const from = path;
    const visit = (node: ts.Node) => {
      const source =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? node.arguments[0]
            : undefined;
      if (source && ts.isStringLiteral(source)) {
        const typeOnly = /^(import|export) type /.test(node.getText());
        const next = typeOnly ? null : resolve(from, source.text);
        if (next) queue.push(next);
      }
      texts.push(...textsOf(node));
      ts.forEachChild(node, visit);
    };
    visit(
      ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      ),
    );
  }
  return found;
}

// The phone page loads its own dictionary and never the PC's.
describe("texts of the phone page", () => {
  const modules = follow("src/deck-main.tsx");

  it("come with the page, whatever file asks for them", () => {
    expect(modules.get("src/lib/alertText.ts")).toContain(
      "chat.alerts.verb.raid",
    );
    const missing = [...modules]
      .filter(([name]) => !PC_ONLY.some(({ file }) => name.startsWith(file)))
      .flatMap(([name, texts]) =>
        texts
          .filter((key) => !(key in carried))
          .map((key) => name + ": " + key),
      );
    expect(missing).toEqual([]);
  });

  it.each([
    ["pt-BR", pt, { ...deckPt, ...sharedPt }],
    ["en", en, { ...deckEn, ...sharedEn }],
    ["es", es, { ...deckEs, ...sharedEs }],
  ] as const)("tell alerts and marks like the PC does, in %s", (...page) => {
    const [locale, whole, own] = page;
    const say = (dict: object) => {
      const i18n = buildI18n(locale, dict as Dict);
      const marks = (["marked", "unavailable", "reconnect", "failed"] as const)
        .map((outcome): PlatformMark[] => [
          { platform: "twitch", outcome },
          { platform: "kick", outcome },
        ])
        .concat([[]]);
      return [
        ...(Object.keys(ALERT_KIND_META) as AlertKind[]).flatMap((kind) => [
          i18n.t(ALERT_KIND_META[kind].verbKey),
          alertDetail({ kind, amount: 1, currency: "JEWELS" }, i18n),
          alertDetail({ kind, amount: 42 }, i18n),
        ]),
        ...marks.map((some) => markFeedback(some, i18n)),
      ];
    };
    expect(say(own)).toEqual(say(whole));
  });
});
