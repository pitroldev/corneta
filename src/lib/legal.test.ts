import { expect, it } from "vitest";
import { legalUrl } from "./legal";

it("opens the legal pages in the language of the app", () => {
  expect(legalUrl("pt-BR", "privacy")).toBe(
    "https://www.corneta.live/legal/privacy",
  );
  expect(legalUrl("en", "terms")).toBe(
    "https://www.corneta.live/en/legal/terms-of-use",
  );
  expect(legalUrl("es", "privacy")).toBe(
    "https://www.corneta.live/es/legal/privacy",
  );
});
