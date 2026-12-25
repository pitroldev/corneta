import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  isDesktopLinux,
  isDesktopMac,
  linuxDownloadPagePath,
  macDownloadPagePath,
  MAC_ARM_DOWNLOAD_PATH,
  MAC_INTEL_DOWNLOAD_PATH,
} from "./download";

const sourcePaths = [
  "../app/_sections/hero.tsx",
  "../app/_sections/closing.tsx",
  "../app/(site)/[locale]/page.tsx",
  "../app/_components/editorial/editorial-chrome.tsx",
  "../app/(site)/[locale]/download/mac/page.tsx",
  "../app/(site)/[locale]/download/linux/page.tsx",
] as const;

const sources = sourcePaths.map((path) =>
  ts.createSourceFile(
    path,
    readFileSync(new URL(path, import.meta.url), "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  ),
);

function elements(source: ts.SourceFile) {
  const result: ts.JsxOpeningLikeElement[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      result.push(node);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return result;
}

function attribute(element: ts.JsxOpeningLikeElement, name: string) {
  const value = element.attributes.properties.find(
    (node): node is ts.JsxAttribute =>
      ts.isJsxAttribute(node) && node.name.getText() === name,
  )?.initializer;
  if (!value) return undefined;
  if (ts.isStringLiteral(value)) return value.text;
  return ts.isJsxExpression(value) ? value.expression?.getText() : undefined;
}

describe("website download links", () => {
  it("uses ordinary anchors for installer downloads", () => {
    const downloads = sources.flatMap(elements).filter((element) => {
      const cta = attribute(element, "data-telemetry-cta");
      return (
        cta === "ctaId" || cta === "macCtaId" || cta?.endsWith("_download")
      );
    });
    expect(downloads.map((element) => attribute(element, "href"))).toEqual([
      "DOWNLOAD_PATH",
      "DOWNLOAD_PATH",
      "DOWNLOAD_PATH",
      "href",
      "href",
    ]);
    expect([MAC_ARM_DOWNLOAD_PATH, MAC_INTEL_DOWNLOAD_PATH]).toEqual([
      "/download?platform=darwin-aarch64",
      "/download?platform=darwin-x86_64",
    ]);

    for (const element of downloads) {
      expect(element.tagName.getText()).toBe("a");
      expect(element.attributes.properties.every(ts.isJsxAttribute)).toBe(true);
      for (const name of [
        "onClick",
        "onMouseEnter",
        "onPointerEnter",
        "prefetch",
        "data-placeholder-link",
      ]) {
        expect(attribute(element, name)).toBeUndefined();
      }
    }
  });

  it("links to localized Mac availability without logging a download", () => {
    const links = sources
      .flatMap(elements)
      .filter(
        (element) =>
          attribute(element, "href") === "macDownloadPagePath(locale)",
      );
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link.tagName.getText()).toBe("a");
      expect(attribute(link, "data-telemetry-cta")).toBeUndefined();
    }
    expect(macDownloadPagePath("en")).toBe("/en/download/mac");
    expect(macDownloadPagePath("pt-BR")).toBe("/pt-BR/download/mac");
    expect(macDownloadPagePath("es")).toBe("/es/download/mac");
  });

  it("links to localized Linux availability without logging a download", () => {
    const links = sources
      .flatMap(elements)
      .filter(
        (element) =>
          attribute(element, "href") === "linuxDownloadPagePath(locale)",
      );
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link.tagName.getText()).toBe("a");
      expect(attribute(link, "data-telemetry-cta")).toBeUndefined();
    }
    expect(linuxDownloadPagePath("en")).toBe("/en/download/linux");
    expect(linuxDownloadPagePath("pt-BR")).toBe("/pt-BR/download/linux");
    expect(linuxDownloadPagePath("es")).toBe("/es/download/linux");
  });

  it("shares the same primary button across the header, hero, FAQ and final call to action", () => {
    const buttons = sources
      .flatMap(elements)
      .filter((element) => element.tagName.getText() === "DownloadButton");
    expect(buttons.map((element) => attribute(element, "ctaId"))).toEqual([
      "header_download",
      "hero_download",
      "faq_download",
      "final_download",
    ]);
  });

  it("does not override download destinations in either page or editorial chrome", () => {
    const footers = sources
      .flatMap(elements)
      .filter((element) => element.tagName.getText() === "SiteFooter");
    expect(footers).toHaveLength(2);
    for (const source of sources) {
      expect(source.text).not.toContain("NEXT_PUBLIC_PRIMARY_CTA_URL");
      for (const element of elements(source)) {
        expect(attribute(element, "downloadUrl")).toBeUndefined();
      }
    }
  });
});

describe("Mac download detection", () => {
  it.each([
    ["MacIntel", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0, true],
    ["", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 0, true],
    ["MacIntel", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 5, false],
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS like Mac OS X)", 5, false],
    ["Win32", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0, false],
    ["Linux x86_64", "Mozilla/5.0 (X11; Linux x86_64)", 0, false],
  ] as const)(
    "detects %s with %s and %i touch points",
    (platform, userAgent, maxTouchPoints, expected) => {
      expect(isDesktopMac({ platform, userAgent, maxTouchPoints })).toBe(
        expected,
      );
    },
  );
});

describe("Linux desktop detection", () => {
  it.each([
    ["Linux x86_64", "Mozilla/5.0 (X11; Linux x86_64)", true],
    ["", "Mozilla/5.0 (X11; Linux aarch64)", true],
    ["Linux armv8l", "Mozilla/5.0 (Linux; Android 15)", false],
    ["Linux x86_64", "Mozilla/5.0 (X11; CrOS x86_64)", false],
    ["Win32", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", false],
  ] as const)("detects %s with %s", (platform, userAgent, expected) => {
    expect(isDesktopLinux({ platform, userAgent })).toBe(expected);
  });
});

describe("website repository links", () => {
  it.each(sources.slice(0, 2))(
    "links the hero and footer to the project repository: $fileName",
    (source) => {
      const links = elements(source).filter(
        (element) =>
          attribute(element, "href") === "https://github.com/pitroldev/corneta",
      );
      expect(links).toHaveLength(1);
      const [link] = links;
      expect(link.tagName.getText()).toBe("a");
      expect(attribute(link, "target")).toBe("_blank");
      expect(attribute(link, "rel")?.split(/\s+/)).toEqual(
        expect.arrayContaining(["noopener", "noreferrer"]),
      );
      expect(attribute(link, "onClick")).toBeUndefined();
      expect(source.text).not.toContain('href="https://github.com/pitroldev"');
    },
  );
});
