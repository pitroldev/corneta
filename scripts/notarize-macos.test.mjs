import { describe, expect, it, vi } from "vitest";
import { notarize } from "./notarize-macos.mjs";

const id = "31415926-5358-4979-8323-846264338327";
const offline = new Error(
  'NSURLErrorDomain Code=-1009 "The Internet connection appears to be offline."',
);
const submitted = { id };
const accepted = { id, status: "Accepted" };

function simulate(responses) {
  let elapsed = 0;
  const run = vi.fn(() => {
    if (!responses.length) throw new Error("Unexpected additional command");
    const response = responses.shift();
    if (response instanceof Error) throw response;
    return JSON.stringify(response);
  });
  const result = notarize("Corneta.zip", "Corneta.app", [], {
    run,
    wait: async (ms) => {
      elapsed += ms;
    },
    now: () => elapsed,
    log: vi.fn(),
  });
  return {
    result,
    commands: () => run.mock.calls.map(([args]) => args.slice(0, 3)),
  };
}

describe("macOS release notarization", () => {
  it("recovers from the runner going offline and polls the original submission until accepted", async () => {
    const check = simulate([
      submitted,
      { id, status: "In Progress" },
      ...Array(6).fill(offline),
      accepted,
      "",
      "",
    ]);
    await check.result;
    expect(check.commands()).toEqual([
      ["notarytool", "submit", "Corneta.zip"],
      ...Array(8).fill(["notarytool", "info", id]),
      ["stapler", "staple", "Corneta.app"],
      ["stapler", "validate", "Corneta.app"],
    ]);
  });

  it("retries temporary upload and ticket download errors", async () => {
    const check = simulate([offline, submitted, accepted, offline, "", ""]);
    await check.result;
    expect(check.commands().map((args) => args[1])).toEqual([
      "submit",
      "submit",
      "info",
      "staple",
      "staple",
      "validate",
    ]);
  });

  it.each(["Invalid", "Rejected", "Unexpected"])(
    "refuses to staple when Apple returns %s",
    async (status) => {
      const check = simulate([submitted, { id, status }]);
      await expect(check.result).rejects.toThrow(status);
      expect(check.commands()).toHaveLength(2);
    },
  );

  it("stops on an authentication failure and on malformed submission responses", async () => {
    for (const response of [
      new Error("HTTP status code: 403"),
      { id: "invalid" },
    ]) {
      const check = simulate([response]);
      await expect(check.result).rejects.toThrow();
      expect(check.commands()).toHaveLength(1);
    }
  });

  it("does not accept another submission's ticket", async () => {
    const check = simulate([submitted, { ...accepted, id: "different" }]);
    await expect(check.result).rejects.toThrow(
      "Unexpected notarization response",
    );
    expect(check.commands()).toHaveLength(2);
  });

  it.each(["command failure", "malformed JSON"])(
    "keeps subprocess arguments and output out of diagnostics after a %s",
    async (failure) => {
      const key = "synthetic-notary-key-id";
      const log = vi.fn();
      const run = vi
        .fn()
        .mockImplementationOnce((args) => {
          throw new Error(`NSURLErrorDomain Code=-1009: ${args.join(" ")}`);
        })
        .mockImplementationOnce((args) => {
          if (failure === "malformed JSON") return key;
          throw Object.assign(new Error(`Command failed: ${args.join(" ")}`), {
            stderr: key,
            stdout: key,
          });
        });
      const error = await notarize(
        "Corneta.zip",
        "Corneta.app",
        ["--key-id", key],
        {
          run,
          wait: async () => {},
          log,
        },
      ).catch((error) => error);
      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe(
        failure === "malformed JSON"
          ? "Invalid JSON response from notarytool submit."
          : "notarytool submit failed.",
      );
      expect(error.stack).not.toContain(key);
      expect(error.cause).toBeUndefined();
      expect(log.mock.calls).toEqual([
        ["Network error during notarytool submit; retrying in 15s."],
      ]);
    },
  );

  it("bounds submission retries and the wait on Apple", async () => {
    const upload = simulate(Array(5).fill(offline));
    await expect(upload.result).rejects.toThrow(
      "Network retries exhausted during notarytool submit.",
    );
    expect(upload.commands()).toHaveLength(5);
    const check = simulate([
      submitted,
      ...Array(180).fill({ id, status: "In Progress" }),
    ]);
    await expect(check.result).rejects.toThrow(id);
    expect(check.commands().at(-1)).toEqual(["notarytool", "info", id]);
  });
});
