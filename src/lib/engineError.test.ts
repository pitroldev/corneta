import { describe, expect, it } from "vitest";
import { engineErrorCause, engineErrorText } from "./engineError";
import { en } from "./i18n/en";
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

describe("engineErrorText", () => {
  it("never says a live that fell did not go out", () => {
    for (const dict of [pt, en])
      for (const cause of ["port", "ingest", "generic"] as const) {
        const say = (fell: boolean) => {
          const { title, hint } = engineErrorText(cause, fell);
          return [dict[title], hint && dict[hint]].join(" ");
        };
        expect(say(true)).toMatch(/caiu|dropped/);
        expect(say(true)).not.toMatch(
          /Não entrou|não receberam|Nada foi|Didn't go live|received nothing|Nothing went/,
        );
        expect(say(false)).not.toBe(say(true));
      }
  });
});
