import { describe, expect, it } from "vitest";
import { isPort, typedPort } from "./localPort";

describe("isPort", () => {
  it("takes only whole numbers from 1 to 65535", () => {
    for (const text of ["1", "1935", "65535"]) expect(isPort(text)).toBe(true);
    for (const text of ["", "  ", "0", "65536", "-1", "19.5", "abc"])
      expect(isPort(text), text).toBe(false);
  });
});

describe("typedPort", () => {
  it("brings a number to the nearest valid port", () => {
    expect(typedPort("1936", 1935)).toBe(1936);
    expect(typedPort("0", 1935)).toBe(1);
    expect(typedPort("99999", 1935)).toBe(65_535);
    expect(typedPort("1936.4", 1935)).toBe(1936);
  });

  it("keeps the port in use when the text is no number", () => {
    expect(typedPort("", 1935)).toBe(1935);
    expect(typedPort("abc", 1935)).toBe(1935);
  });
});
