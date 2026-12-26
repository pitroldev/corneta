import { describe, expect, it } from "vitest";
import { KINDS } from "../alerts";
import type { OverlayCode } from "../saved";
import {
  allFit,
  codedWhole,
  sameCode,
  textOf,
  tidy,
  turnedOff,
  withCode,
  withText,
} from "./edit";
import { MAX_CODE } from "./options";

describe("editing the code of an overlay", () => {
  it("writes in the text of the way that is on and keeps the others", () => {
    const page = { use: "html", html: { css: "a{}" }, css: "b{}" } as const;
    const next = withText(page, "html", "<p>");
    expect(next).toEqual({
      use: "html",
      html: { css: "a{}", html: "<p>" },
      css: "b{}",
    });
    expect(textOf(next, "html")).toBe("<p>");
    expect(textOf({ ...next, use: "css" }, "css")).toBe("b{}");
    expect(textOf({ ...next, use: "none" }, "css")).toBe("");
    expect(withText({}, "css", "x")).toEqual({});
  });

  it("leaves out what says nothing, as the settings do", () => {
    expect(
      tidy({ use: "html", css: "", html: { html: "", js: "" }, width: 600 }),
    ).toEqual({ use: "html", width: 600 });
    expect(
      sameCode({ html: { html: "a", css: "" } }, { html: { html: "a" } }),
    ).toBe(true);
    expect(
      sameCode(
        { html: { js: "b", html: "a" } },
        { html: { html: "a", js: "b" } },
      ),
    ).toBe(true);
    expect(sameCode({ use: "css", css: "a" }, { css: "a" })).toBe(false);
    expect(sameCode(undefined, {})).toBe(true);
    const codes: OverlayCode = { chat: { use: "css", css: "a" } };
    expect(withCode(codes, "chat", { css: "" })).toEqual({});
    expect(withCode(codes, "alerts.tip", { use: "none" })).toEqual({
      ...codes,
      "alerts.tip": { use: "none" },
    });
  });

  it("only saves what fits", () => {
    const full = "a".repeat(MAX_CODE);
    expect(allFit({ chat: { css: full } })).toBe(true);
    expect(allFit({ chat: { html: { js: `${full}a` } } })).toBe(false);
    const page = { html: full, css: full, js: full };
    expect(allFit({ chat: { html: page, streamlabs: page } })).toBe(false);
  });

  it("gives an overlay back to Corneta without losing what was written", () => {
    const css = { use: "css", css: "a{}" } as const;
    expect(
      turnedOff(
        { chat: css, alerts: css, "alerts.tip": { use: "none" } },
        "alerts",
      ),
    ).toEqual({ chat: css, alerts: { css: "a{}" } });
  });

  it("knows when nothing is left for Corneta to draw", () => {
    const html = { use: "html", html: { html: "x" } } as const;
    expect(codedWhole({ chat: html }, "chat")).toBe(true);
    expect(codedWhole({ chat: { ...html, html: {} } }, "chat")).toBe(false);
    expect(codedWhole({ chat: { use: "css", css: "a{}" } }, "chat")).toBe(
      false,
    );
    expect(codedWhole({ alerts: html }, "alerts")).toBe(true);
    expect(
      codedWhole({ alerts: html, "alerts.tip": { use: "none" } }, "alerts"),
    ).toBe(false);
    const each = Object.fromEntries(
      KINDS.map((kind) => [`alerts.${kind}`, html]),
    );
    expect(codedWhole(each, "alerts")).toBe(true);
    expect(codedWhole(undefined, "alerts")).toBe(false);
  });
});
