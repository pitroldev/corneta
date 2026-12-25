import { beforeEach, describe, expect, it } from "vitest";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { interpolate, type Locale } from "./i18n/locale";
import { pt } from "./i18n/pt";
import type { I18n } from "./i18n";
import { announceSignOut } from "./signOut";
import { useToasts } from "./toast";

const dicts = { "pt-BR": pt, en, es };
const said = (
  id: string,
  remoteRevoke: "confirmed" | "unconfirmed",
  locale: Locale,
) => {
  const t: I18n["t"] = (key, vars) => interpolate(dicts[locale][key], vars);
  announceSignOut(id, { remoteRevoke }, { t, locale });
  return useToasts.getState().toasts.map((toast) => toast.message);
};

describe("announceSignOut", () => {
  beforeEach(() => useToasts.setState({ toasts: [] }));

  it("says that the access also ended on the platform", () => {
    expect(said("kick", "confirmed", "pt-BR")).toEqual([
      "Você saiu. O acesso acabou aqui e na Kick.",
    ]);
    expect(said("kick", "confirmed", "en")).toContain(
      "Signed out. Access ended here and on Kick.",
    );
    expect(said("kick", "confirmed", "es")).toContain(
      "Cerraste sesión. El acceso terminó aquí y en Kick.",
    );
  });

  it("does not claim what the platform did not confirm", () => {
    const [message] = said("kick", "unconfirmed", "pt-BR");
    expect(message).not.toContain("acabou");
    expect(message).toContain("Kick");
  });
});
