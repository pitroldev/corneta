import { describe, expect, it } from "vitest";
import { wornLook } from "../settings";
import { readFields, withField } from "./fields";
import { codedBy, type Coded } from "./options";
import { prepare } from "./prepare";
import { inLanguage, SLOTS, slotsBy } from "./slots";
import { SURFACES, type Surface } from "../look";
import type { OwnCode } from "../saved";

const coded = (code: OwnCode, surface: Surface = "chat"): Coded =>
  codedBy(code, surface, wornLook({}, surface), "bottom-left", 22)!;

const own = (html: string, css = "", js = "") =>
  prepare(coded({ use: "html", html: { html, css, js } }), "chat");
const theme = (
  page: OwnCode["streamlabs"],
  surface: Surface = "chat",
  fadeSecs = 0,
) =>
  prepare(
    coded({ use: "streamlabs", streamlabs: page }, surface),
    surface,
    surface === "chat" ? { max: 12, fadeSecs, badges: true } : undefined,
  );

describe("the texts before a frame runs them", () => {
  it("only ask for addresses with encryption", () => {
    const { html, css, js } = own(
      '<img src="//a.b/c.png"><svg xmlns="http://www.w3.org/2000/svg"></svg>',
      "@import url(http://fonts.x.com/a); a { background: url(//c.d/e) }",
      'load("http://e.f/g.js"); // http://localhost:1\nconst a = b //c.d',
    );
    expect(html).toBe(
      '<img src="https://a.b/c.png"><svg xmlns="http://www.w3.org/2000/svg"></svg>',
    );
    expect(css).toBe(
      "@import url(https://fonts.x.com/a); a { background: url(https://c.d/e) }",
    );
    expect(js).toBe(
      'load("https://e.f/g.js"); // http://localhost:1\nconst a = b //c.d',
    );
  });

  it("give CSS its words as variables, and leave the script as it is", () => {
    const { html, css, js } = own(
      '<b style="color:{cor}">{nome}</b><hr color="{cor1}">',
      "b { color: {cor}; border-color: {color1}; font-family: {letra} } {nada}",
      "const { nome } = {nome}; {cor1}",
    );
    expect(css).toBe(
      "b { color: var(--color); border-color: var(--color1); font-family: var(--font) } {nada}",
    );
    // Whoever appears is only known later.
    expect(html).toContain('<b style="color:{cor}">{nome}</b>');
    expect(html).toMatch(/<hr color="#[0-9a-f]{6}">/);
    expect(js).toBe("const { nome } = {nome}; {cor1}");
  });

  it("fill a theme with its fields, but not the variables of its script", () => {
    const fields = JSON.stringify({
      cor: { type: "colorpicker", value: "#123456" },
      borda: { type: "textfield", value: "1px solid {cor}" },
      letra: { type: "fontpicker", value: "Open Sans" },
    });
    const { html, css, js } = theme({
      html: "/* by me */ <p title='{cor}'>{from}</p>",
      css: "p { border: {borda}; font-size: {font_size}; color: {text_color} }",
      js: "const a = '{cor}', b = `${cor} {cor}`",
      fields,
    });
    expect(html.trim()).toBe("<p title='#123456'>{from}</p>");
    expect(css).toContain(
      "p { border: 1px solid #123456; font-size: 22px; color: #ffffff }",
    );
    expect(css).toMatch(/^@import url\("https:[^"]+family=Open\+Sans:/);
    expect(js).toBe("const a = '#123456', b = `${cor} #123456`");
  });

  it("never lets a line of a theme leave when nothing should", () => {
    const css = "div { animation: fadeOut 1s {message_hide_delay} }";
    expect(theme({ css }).css).toContain("99999999s");
    expect(theme({ css }, "chat", 30).css).toContain("fadeOut 1s 30s }");
  });

  it("complete a theme with the parts its author did not touch", () => {
    const bare = theme({ js: "//" });
    expect(bare.html).toContain('id="chatlist_item"');
    expect(bare.css).toContain("#log");
    expect(theme({ html: "<style>p{}</style>" }).css).toBe("");
    expect(theme({ css: "p{}" }, "alerts").html).toContain("alert-message");
  });
});

describe("the words of a page", () => {
  it.each(SURFACES)("mean one thing each on the %s", (surface) => {
    const known = slotsBy(surface);
    for (const id of SLOTS[surface]) {
      expect(known.get(id)).toBe(id);
      for (const lang of ["pt-BR", "en", "es"] as const) {
        const written = inLanguage(`{${id}}`, surface, lang);
        expect(known.get(written.slice(1, -1)), `${written} ${lang}`).toBe(id);
      }
    }
  });
});

describe("the fields of a theme", () => {
  it("are read the way their authors leave them", () => {
    const json = `{
      // colours
      "bg": { "label": "Fundo", "type": "colorpicker", "value": "#fff" },
      "size": { "type": "slider", "value": 5, "min": "2", "max": 9, "steps": 0.5 },
      "way": { "type": "dropdown", "options": { "a": "First", "b": "Second" } },
      "link": { "type": "novidade", "value": "http://a//b" }, /* the end */
    }`;
    const fields = readFields(json)!;
    expect(fields).toEqual([
      { key: "bg", label: "Fundo", kind: "color", value: "#fff" },
      {
        key: "size",
        label: "size",
        kind: "slider",
        value: "5",
        min: 2,
        max: 9,
        step: 0.5,
      },
      {
        key: "way",
        label: "way",
        kind: "choice",
        value: "a",
        options: [
          { value: "a", label: "First" },
          { value: "b", label: "Second" },
        ],
      },
      { key: "link", label: "link", kind: "text", value: "http://a//b" },
    ]);
    expect(readFields("{ nada")).toBeNull();
    expect(readFields("[1]")).toBeNull();
    expect(readFields(" ")).toEqual([]);
  });

  it("change one at a time, and numbers stay numbers", () => {
    const json = '{"a":{"value":1,"x":2},"b":{"value":"c"}}';
    const changed = withField(withField(json, "a", "7"), "b", "8");
    expect(JSON.parse(changed)).toEqual({
      a: { value: 7, x: 2 },
      b: { value: "8" },
    });
    expect(withField(json, "nada", "1")).toBe(json);
  });
});
