import { describe, expect, it } from "vitest";
import {
  engineErrorCause,
  engineErrorTitle,
  engineErrorWhy,
} from "./engineError";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { pt } from "./i18n/pt";

describe("engineErrorCause", () => {
  it("offers the port fix only for a taken ingest port", () => {
    expect(engineErrorCause("ingest_port_in_use")).toBe("port");
  });

  it("groups the ingest server failures that a retry can clear", () => {
    for (const code of [
      "mediamtx_died",
      "mediamtx_spawn_failed",
      "local_port_in_use",
    ])
      expect(engineErrorCause(code)).toBe("ingest");
  });

  it("falls back to the generic panel for unknown or missing codes", () => {
    expect(engineErrorCause("engine_start_failed")).toBe("generic");
    expect(engineErrorCause(undefined)).toBe("generic");
  });
});

describe("the words of a failure", () => {
  const CAUSES = ["port", "ingest", "generic"] as const;

  it("never says a live that fell did not go out", () => {
    for (const dict of [pt, en, es])
      for (const cause of CAUSES) {
        const why = engineErrorWhy(cause, true);
        const said = [dict[engineErrorTitle(true)], why && dict[why]].join(" ");
        expect(said).toMatch(/caiu|dropped|cayó/);
        expect(said).not.toMatch(
          /Não entrou|Nada foi|Didn't go live|Nothing went|No salió|Nada llegó/,
        );
        expect(dict[engineErrorTitle(false)]).not.toBe(
          dict[engineErrorTitle(true)],
        );
      }
  });

  it("leaves a failure it cannot name to the engine's own message", () => {
    expect(engineErrorWhy("generic", false)).toBeNull();
  });
});
