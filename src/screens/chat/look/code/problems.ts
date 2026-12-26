/** What is wrong with the code, found by reading it or by running it. */
import { TABS_OF, textOf, type Tab } from "../../../../overlay/code/edit";
import { readFields } from "../../../../overlay/code/fields";
import { fits } from "../../../../overlay/code/options";
import type { Problem } from "../../../../overlay/code/protocol";
import type { OwnCode } from "../../../../overlay/saved";
import { typosIn, type Words } from "./tokens";

export type Listed =
  | {
      kind: "word" | "script" | "missing" | "blocked";
      text: string;
      tab?: Tab;
      line?: number;
    }
  | { kind: "fields" | "large"; text?: undefined; tab: Tab; line?: number };

/** More than these say nothing that the first ones did not. */
const MOST = 20;

/** The line that the browser stopped at while it read some JSON. */
function lineOfError(json: string): number | undefined {
  try {
    JSON.parse(json);
  } catch (error) {
    const at = /position (\d+)/.exec(String(error))?.[1];
    if (at) return json.slice(0, Number(at)).split("\n").length;
  }
  return undefined;
}

/** What shows without running anything. */
export function readProblems(code: OwnCode, known: Words["known"]): Listed[] {
  const { use } = code;
  if (!use || use === "none") return [];
  const large = TABS_OF[use]
    .filter((tab) => !fits(textOf(code, tab)))
    .map((tab) => ({ kind: "large", tab }) as const);
  if (use === "html") {
    const page = textOf(code, "html");
    const lines = page.split("\n");
    const typos = typosIn(page, known).map((text) => ({
      kind: "word" as const,
      text,
      tab: "html" as const,
      line: lines.findIndex((line) => line.includes(text)) + 1,
    }));
    return [...large, ...typos];
  }
  const fields = textOf(code, "fields");
  return use === "streamlabs" && !readFields(fields)
    ? [...large, { kind: "fields", tab: "fields", line: lineOfError(fields) }]
    : large;
}

/** The same complaint comes once for each alert or message, but it is worth reading once. */
export const withProblem = (
  before: readonly Problem[],
  next: Problem,
): readonly Problem[] =>
  before.length >= MOST ||
  before.some(
    ({ kind, text, line }) =>
      kind === next.kind && text === next.text && line === next.line,
  )
    ? before
    : [...before, next];

export const ranProblems = (problems: readonly Problem[]): Listed[] =>
  problems.map((problem) => ({
    ...problem,
    ...(problem.line && { tab: "js" as const }),
  }));
