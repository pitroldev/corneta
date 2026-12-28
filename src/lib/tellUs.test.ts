import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const openExternal = vi.hoisted(() => vi.fn());
vi.mock("./utils", () => ({ openExternal }));

import {
  continueOnGitHub,
  issueText,
  issueTitle,
  issueUrl,
  useTellUs,
} from "./tellUs";

const DETAILS = "Corneta 0.21.0 on windows x86_64\nLatest errors (UTC): none";
const writeText = vi.fn();

beforeEach(() => {
  openExternal.mockReset().mockResolvedValue(undefined);
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  useTellUs.setState({ open: true, what: "", sent: null });
});
afterEach(() => vi.unstubAllGlobals());

describe("the title of the message", () => {
  it.each([
    ["  o chat parou\nno meio da live", "o chat parou"],
    ["curto", "curto"],
    ["a".repeat(70), "a".repeat(70)],
    [`${"palavra ".repeat(12)}`, `${"palavra ".repeat(8).trim()}…`],
    ["a".repeat(90), `${"a".repeat(70)}…`],
  ])("comes from the first line of %j", (what, title) => {
    expect(issueTitle(what)).toBe(title);
  });

  it("does not cut an emoji in half", () => {
    expect(issueTitle("📯".repeat(80))).toBe(`${"📯".repeat(70)}…`);
  });
});

describe("the address of the form", () => {
  it("carries what was written and the summary, whole", () => {
    const what = "O chat parou & não voltou?\n1 + 1 = 100% #ação";
    const url = new URL(issueUrl(what, DETAILS)!);
    expect(url.origin + url.pathname).toBe(
      "https://github.com/pitroldev/corneta/issues/new",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: "app.yml",
      title: "O chat parou & não voltou?",
      what,
      details: DETAILS,
    });
  });

  it("is one the native side opens, or none", () => {
    for (let length = 1; length < 2_400; length += 7) {
      const url = issueUrl("ã ".repeat(length), DETAILS);
      if (url === null) continue;
      expect(url.length).toBeLessThanOrEqual(2_048);
      expect(url).not.toMatch(/\s/);
    }
    expect(issueUrl("x".repeat(2_048), DETAILS)).toBeNull();
  });
});

describe("continuing on GitHub", () => {
  it("opens the form filled in and copies nothing", async () => {
    useTellUs.setState({ what: "o chat parou" });
    await continueOnGitHub(DETAILS);
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(
      issueUrl("o chat parou", DETAILS),
    );
    expect(writeText).not.toHaveBeenCalled();
    expect(useTellUs.getState()).toMatchObject({
      sent: "filled",
      what: "o chat parou",
    });
  });

  it("copies a text that is too long and opens the empty form", async () => {
    const what = "muito texto ".repeat(300);
    useTellUs.setState({ what });
    await continueOnGitHub(DETAILS);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(issueText(what, DETAILS));
    expect(openExternal).toHaveBeenCalledExactlyOnceWith(
      "https://github.com/pitroldev/corneta/issues/new?template=app.yml",
    );
    expect(useTellUs.getState().sent).toBe("copied");
  });

  it("does not open an empty form when the text could not be copied", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    useTellUs.setState({ what: "muito texto ".repeat(300) });
    await expect(continueOnGitHub(DETAILS)).rejects.toThrow("denied");
    expect(openExternal).not.toHaveBeenCalled();
    expect(useTellUs.getState().sent).toBeNull();
  });
});
