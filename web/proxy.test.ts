import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { LOCALE_COOKIE } from "./lib/i18n";
import { config, proxy } from "./proxy";

function request(path: string, acceptLanguage = "pt-BR", cookie = "") {
  return new NextRequest(`https://www.corneta.live${path}`, {
    headers: { "accept-language": acceptLanguage, cookie },
  });
}

describe("site proxy", () => {
  it("keeps prefixed routes direct and negotiates language only at the root", () => {
    for (const path of [
      "/en/help",
      "/en/help/obs/first-live",
      "/en/guides",
      "/en/guides/multistream/obs-multistream",
      "/en/search?q=obs",
      "/es/help",
      "/es/guides/multistream/obs-multistream",
      "/api/health",
    ]) {
      const response = proxy(request(path, "en-US"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
      expect(response.headers.get("location")).toBeNull();
    }

    const root = proxy(request("/", "en-US"));
    expect(root.status).toBe(307);
    expect(root.headers.get("location")).toBe("https://www.corneta.live/en");
  });

  it("runs only at the root; collection routing is static configuration", () => {
    expect(config.matcher).toEqual(["/"]);
  });

  it("redirects the root to Portuguese or Spanish only when the visitor signals it, varying by preference", () => {
    const pt = proxy(request("/", "pt-BR,pt;q=0.9"));
    expect(pt.status).toBe(307);
    expect(pt.headers.get("location")).toBe("https://www.corneta.live/pt-BR");
    expect(pt.headers.get("vary")).toBe("Accept-Language, Cookie");
    for (const header of ["es-MX,es;q=0.9,en;q=0.8", "es", "ca,es-ES;q=0.9"]) {
      const es = proxy(request("/", header));
      expect(es.status).toBe(307);
      expect(es.headers.get("location")).toBe("https://www.corneta.live/es");
      expect(es.headers.get("vary")).toBe("Accept-Language, Cookie");
    }
    for (const header of ["en-US,en;q=0.9", "de-DE", "*", ""]) {
      const en = proxy(request("/", header));
      expect(en.status).toBe(307);
      expect(en.headers.get("location")).toBe("https://www.corneta.live/en");
      expect(en.headers.get("vary")).toBe("Accept-Language, Cookie");
    }
  });

  it("lets the language chosen on the site win over the browser's", () => {
    for (const [saved, path] of [
      ["es", "/es"],
      ["en", "/en"],
      ["pt-BR", "/pt-BR"],
      ["fr", "/pt-BR"],
    ]) {
      const response = proxy(
        request("/", "pt-BR", `${LOCALE_COOKIE}=${saved}`),
      );
      expect(response.headers.get("location")).toBe(
        `https://www.corneta.live${path}`,
      );
    }
  });
});
