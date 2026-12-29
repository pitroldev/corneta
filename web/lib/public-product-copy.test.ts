import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { pt } from "./i18n/pt";
import { LEGAL_ACCEPT_VERSION, LEGAL_UPDATED_ISO } from "./legal";

function source(relativePath: string) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8").replace(
    /\s+/g,
    " ",
  );
}

describe("public product claims", () => {
  it("separates uninstalling, disconnecting, revocation and vault cleanup in every language", () => {
    const ptPrivacy = source(
      "../app/(legal)/[locale]/legal/_content/privacy.pt.tsx",
    );
    const enPrivacy = source(
      "../app/(legal)/[locale]/legal/_content/privacy.en.tsx",
    );
    const esPrivacy = source(
      "../app/(legal)/[locale]/legal/_content/privacy.es.tsx",
    );
    for (const text of [ptPrivacy]) {
      expect(text).toMatch(/desconecte suas contas na Corneta/i);
      expect(text).toMatch(/revogue o acesso nas plataformas/i);
      expect(text).toMatch(/desinstalar (?:o aplicativo )?não garante/i);
      expect(text).not.toMatch(/desinstalar o app apaga|some ao desinstalar/i);
      expect(text).not.toContain("A revogação vale imediatamente");
    }
    for (const text of [enPrivacy]) {
      expect(text).toMatch(/disconnect your accounts in Corneta/i);
      expect(text).toMatch(/revoke access on the platforms/i);
      expect(text).toMatch(/uninstalling (?:the app )?does not guarantee/i);
      expect(text).not.toMatch(/uninstalling the app wipes|vault goes away/i);
      expect(text).not.toContain("Revocation takes effect immediately");
    }
    for (const text of [esPrivacy]) {
      expect(text).toMatch(/desconecta tus cuentas en Corneta/i);
      expect(text).toMatch(/revoca el acceso en las plataformas/i);
      expect(text).toMatch(/desinstalar (?:la aplicación )?no garantiza/i);
      expect(text).not.toMatch(/desinstalar la app (?:borra|elimina)/i);
      expect(text).not.toMatch(
        /la revocación (?:vale|surte efecto) de inmediato/i,
      );
    }
    expect(ptPrivacy).toContain("Gerenciador de Credenciais do Windows");
    expect(ptPrivacy).toContain("Não apague credenciais de outros aplicativos");
    expect(ptPrivacy).toContain("a limpeza pode estar incompleta");
    expect(enPrivacy).toContain("Windows Credential Manager");
    expect(enPrivacy).toContain("Do not delete other apps’ credentials");
    expect(enPrivacy).toContain("cleanup may be incomplete");
    expect(esPrivacy).toContain("Administrador de credenciales de Windows");
    expect(esPrivacy).toContain("No borres credenciales de otras aplicaciones");
    expect(esPrivacy).toContain("la limpieza puede estar incompleta");

    const service = source("../../src-tauri/src/keys.rs").match(
      /const SERVICE: &str = "([^"]+)";/,
    )?.[1];
    expect(service).toBe("br.com.pitroldev.corneta");
    expect(ptPrivacy).toContain(`<code>${service}</code>`);
    expect(enPrivacy).toContain(`<code>${service}</code>`);
    expect(esPrivacy).toContain(`<code>${service}</code>`);
  });

  it("keeps the factual privacy correction separate from acceptance versioning", () => {
    expect(LEGAL_UPDATED_ISO >= "2026-09-07").toBe(true);
    expect(LEGAL_ACCEPT_VERSION).toBe("2026-08-01");
  });

  it.each([
    ["pt", pt],
    ["en", en],
    ["es", es],
  ] as const)(
    "does not claim undocumented platform validation in %s",
    (locale, dict) => {
      const copy = Object.values(dict).join(" ");
      const terms = source(
        `../app/(legal)/[locale]/legal/_content/terms.${locale}.tsx`,
      );

      for (const text of [copy, terms]) {
        expect(text).not.toMatch(/transmissão real documentada/i);
        expect(text).not.toMatch(/transmisión real documentada/i);
        expect(text).not.toMatch(/documented (?:real|end-to-end) stream/i);
        expect(text).not.toMatch(/documented a real stream/i);
      }
    },
  );

  it("asks users to verify their own destinations in every language", () => {
    expect(pt["steps.platforms.note.validation"]).toContain(
      "Teste cada destino com a sua conta e configuração",
    );
    expect(en["steps.platforms.note.validation"]).toContain(
      "Test each destination with your account and setup",
    );
    expect(es["steps.platforms.note.validation"]).toContain(
      "Prueba cada destino con tu cuenta y tu configuración",
    );
    expect(
      source("../app/(legal)/[locale]/legal/_content/terms.pt.tsx"),
    ).toContain("Faça um teste prévio com cada destino");
    expect(
      source("../app/(legal)/[locale]/legal/_content/terms.en.tsx"),
    ).toContain("Test each destination beforehand");
    expect(
      source("../app/(legal)/[locale]/legal/_content/terms.es.tsx"),
    ).toContain("Haz una prueba previa con cada destino");
  });

  it("uses the same platform disclosure in llms.txt and the landing page", () => {
    const llms = source("../app/llms.txt/route.ts");
    expect(llms).toContain('t("chrome.llms.platforms.body")');
    expect(llms).toContain('t("steps.platforms.note.validation")');
    expect(llms).not.toMatch(/transmissão real documentada/i);
    expect(source("../app/_sections/steps.tsx")).toContain(
      't("steps.platforms.note.validation")',
    );
  });

  it("distinguishes RTMP input from the OBS-only integration", () => {
    const product = source("../PRODUCT.md");
    expect(product).not.toContain("Requires OBS to produce the stream");
    expect(product).toContain("Requires an RTMP-compatible video/audio source");
    expect(product).toContain("OBS is recommended but not required");
    expect(product).toContain("Automatic setup");
    expect(product).toContain("the built-in stats are specific to OBS");
    const ptTerms = source(
      "../app/(legal)/[locale]/legal/_content/terms.pt.tsx",
    );
    const enTerms = source(
      "../app/(legal)/[locale]/legal/_content/terms.en.tsx",
    );
    expect(ptTerms).toContain("outro programa compatível com RTMP");
    expect(ptTerms).not.toContain("depende do OBS para produzir");
    expect(enTerms).toContain("another RTMP-compatible streaming app");
    expect(enTerms).not.toContain("depends on OBS to produce");
    const esTerms = source(
      "../app/(legal)/[locale]/legal/_content/terms.es.tsx",
    );
    expect(esTerms).toContain("otro programa compatible con RTMP");
    expect(esTerms).not.toContain("depende de OBS para producir");
  });

  it("says the OBS integration reads the WebSocket port from OBS instead of fixing it", () => {
    const native = source("../../src-tauri/src/obs_env.rs");
    const guide = source(
      "../content/pt-BR/help/streaming-software/automatic-obs-setup.mdx",
    );
    const troubleshooting = source(
      "../content/pt-BR/help/troubleshooting/obs-not-found.mdx",
    );
    const connection = native.split("fn connection(")[1]?.split("}")[0] ?? "";
    expect(connection.match(/websocket_settings\(\)/g)).toHaveLength(1);
    expect(connection).toContain(".map(|s| s.port)");
    expect(connection).toContain(
      "password_from(settings.as_ref(), configured)",
    );
    expect(guide).toContain(
      "a Corneta lê a porta e a senha nas configurações do próprio OBS",
    );
    expect(guide).not.toContain("mantenha a porta");
    expect(troubleshooting).toContain(
      "a Corneta lê a porta nas configurações do OBS",
    );
    expect(troubleshooting).not.toContain("A Corneta não deixa trocar");
  });

  it.each([
    [
      "pt-BR",
      "a Corneta abre ele e começa a transmissão",
      "Aperte **BORA AO VIVO** primeiro e só depois inicie a transmissão nele",
    ],
    [
      "en",
      "Corneta opens it and starts its stream",
      "Press **GO LIVE** first, and only then start the stream in it",
    ],
    [
      "es",
      "Corneta lo abre e inicia su transmisión",
      "Pulsa **¡VAMOS EN VIVO!** primero y solo después inicia la transmisión en él",
    ],
  ])(
    "starts Corneta before the app that sends the first picture in %s",
    (locale, withObs, withAnotherApp) => {
      const guide = source(
        `../content/${locale}/help/getting-started/first-stream.mdx`,
      );
      expect(guide).toContain(withObs);
      expect(guide).toContain(withAnotherApp);
    },
  );
});
