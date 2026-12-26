import { expect, it } from "vitest";
import { MAX_CODE } from "../../../../overlay/code/options";
import type { Problem } from "../../../../overlay/code/protocol";
import { ranProblems, readProblems, withProblem } from "./problems";

const known = (name: string) => name === "nome";

it("finds what is wrong by reading", () => {
  expect(readProblems({ css: "x" }, known)).toEqual([]);
  expect(
    readProblems(
      { use: "html", html: { html: "<p>\n{nome}\n{nmoe}</p>", js: "({x})" } },
      known,
    ),
  ).toEqual([{ kind: "word", text: "{nmoe}", tab: "html", line: 3 }]);
  expect(
    readProblems({ use: "css", css: "a".repeat(MAX_CODE + 1) }, known),
  ).toEqual([{ kind: "large", tab: "css" }]);
  expect(
    readProblems({ use: "streamlabs", streamlabs: { fields: "{" } }, known),
  ).toMatchObject([{ kind: "fields", tab: "fields" }]);
  expect(
    readProblems({ use: "streamlabs", streamlabs: { html: "{x}" } }, known),
  ).toEqual([]);
});

it("lists each problem of a run once, and never too many", () => {
  const problem = {
    kind: "script",
    text: "x is not defined",
    line: 2,
  } as const;
  const once = withProblem([], problem);
  expect(withProblem(once, { ...problem })).toBe(once);
  expect(withProblem(once, { ...problem, line: 3 })).toHaveLength(2);
  let many: readonly Problem[] = [];
  for (let line = 1; line < 99; line++)
    many = withProblem(many, { ...problem, line });
  expect(many).toHaveLength(20);
  expect(ranProblems(once)).toEqual([{ ...problem, tab: "js" }]);
  expect(ranProblems([{ kind: "missing", text: "https://a.b/c" }])).toEqual([
    { kind: "missing", text: "https://a.b/c" },
  ]);
});
