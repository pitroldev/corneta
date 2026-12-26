import { expect, it } from "vitest";
import { readFiles, tabOf } from "./files";

it("puts each file of a theme in its tab", () => {
  const named = {
    "index.html": "html",
    "theme.CSS": "css",
    "script.js": "js",
    "fields.json": "fields",
    "HTML.txt": "html",
    "Custom Fields.txt": "fields",
    "2 - CSS.txt": "css",
    "JS.txt": "js",
    "javascript.txt": "js",
  };
  for (const [name, tab] of Object.entries(named))
    expect(tabOf(name, ""), name).toBe(tab);
});

it("reads what is inside when the name says nothing", () => {
  const texts = {
    '<div id="log"></div>': "html",
    ".a { color: red }": "css",
    "const a = 1;": "js",
    '{ "cor": { "type": "colorpicker", "value": "#fff" } }': "fields",
  };
  for (const [text, tab] of Object.entries(texts))
    expect(tabOf("chat.txt", text), text).toBe(tab);
});

it("joins files of the same tab and refuses the ones no theme would have", async () => {
  const file = (name: string, text: string) => new File([text], name);
  expect(
    await readFiles([file("a.css", "a{}\r\nb{}"), file("b.css", "c{}")]),
  ).toEqual({ css: "a{}\nb{}\n\nc{}" });
  const huge = file("movie.css", "x".repeat(2_000_001));
  await expect(readFiles([huge])).rejects.toMatchObject({
    why: "large",
    file: "movie.css",
  });
  const clip = file("clip.mp4", "\0\0\0 ftypisom");
  await expect(readFiles([file("a.css", ""), clip])).rejects.toMatchObject({
    why: "other",
    file: "clip.mp4",
  });
});
