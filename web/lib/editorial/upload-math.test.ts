import { describe, expect, it } from "vitest";
import { LOCALES } from "../i18n";
import {
  answerFor,
  readMbps,
  showMbps,
  uploadFor,
  withSound,
  writeMbps,
} from "./upload-math";

describe("the upload calculator", () => {
  it.each(LOCALES)("reads back what it writes in a field, in %s", (locale) => {
    for (const value of [0, 0.5, 2.5, 4.54, 7.125, 100, 1000])
      expect(readMbps(writeMbps(value, locale))).toBe(value);
  });

  it("takes a comma or a dot, and nothing outside what a connection can do", () => {
    expect(readMbps("4,5")).toBe(4.5);
    expect(readMbps(" 4.5 ")).toBe(4.5);
    expect(readMbps("9999")).toBe(1000);
    expect(readMbps("")).toBe(0);
  });

  it("asks for a fifth more than the sum, with the sound of each platform in it", () => {
    const total = withSound(6) + withSound(6) + withSound(0);
    expect(showMbps(total, "en")).toBe("12.3");
    expect(uploadFor(total)).toEqual({ least: 15, calm: [19, 25] });
    expect(uploadFor(10).least).toBe(12);
    expect(showMbps(uploadFor(0).least, "en")).toBe("0");
  });

  it("answers with the same rules it shows", () => {
    expect(answerFor(15, 10)).toBe("plenty");
    expect(answerFor(12, 10)).toBe("fits");
    expect(answerFor(10, 10)).toBe("tight");
    expect(answerFor(9.9, 10)).toBe("over");
  });
});
