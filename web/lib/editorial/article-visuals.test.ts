import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { editorialAssetManifestSchema } from "./schema";

const web = fileURLToPath(new URL("../..", import.meta.url));
const LOCALES = ["pt-BR", "en", "es"] as const;

const read = (file: string) => readFileSync(path.join(web, file), "utf8");

/** Address without the language → body of each article. */
function articles(locale: (typeof LOCALES)[number]): Map<string, string> {
  const root = path.join(web, "content", locale);
  return new Map(
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".mdx"))
      .sort()
      .map((file) => [
        file.replaceAll("\\", "/"),
        readFileSync(path.join(root, file), "utf8"),
      ]),
  );
}

const inOrder = (body: string) =>
  [
    ...body.matchAll(
      /<(?:Drawing name|ContentImage baseName|Words names)="([^"]+)"/g,
    ),
  ].map(([, name]) => name.replace(/-(?:en|es)$/, ""));

describe("pictures and drawings of the articles", () => {
  it("shows the same ones, in the same order, in every language", () => {
    const [pt, ...translations] = LOCALES.map(articles);
    for (const translation of translations) {
      expect([...translation.keys()]).toEqual([...pt.keys()]);
      for (const [address, body] of pt)
        expect(inOrder(translation.get(address)!), address).toEqual(
          inOrder(body),
        );
    }
  });

  it("explains every number drawn over a picture", () => {
    const { assets } = editorialAssetManifestSchema.parse(
      JSON.parse(read("content/assets/manifest.json")),
    );
    const marks = new Map(
      assets.map(({ baseName, marks }) => [baseName, marks?.length ?? 0]),
    );
    for (const locale of LOCALES)
      for (const [address, body] of articles(locale))
        for (const [, name, , pins = ""] of body.matchAll(
          /<ContentImage baseName="([^"]+)"([^>]*)\/>(?:\s*<Pins>([\s\S]*?)<\/Pins>)?/g,
        ))
          expect(
            pins.match(/^\d+\. /gm)?.length ?? 0,
            `${locale}/${address}: ${name}`,
          ).toBe(marks.get(name));
  });

  it("uses every drawing that exists, and only those", () => {
    const [, registry] = read(
      "app/_components/editorial/drawings/index.tsx",
    ).split("export const DRAWINGS = {");
    const existing = [
      ...registry.split("}")[0].matchAll(/^ {2}"?([a-z0-9-]+)"?: \w+,$/gm),
    ].map(([, name]) => name);
    const used = new Set(
      [...articles("pt-BR").values()].flatMap((body) =>
        [...body.matchAll(/<Drawing name="([^"]+)"/g)].map(([, name]) => name),
      ),
    );
    expect(existing.length).toBeGreaterThan(0);
    expect([...used].sort()).toEqual([...existing].sort());
  });
});
