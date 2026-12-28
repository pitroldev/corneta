import { describe, expect, it } from "vitest";
import { buildI18n } from "./core";
import type { Dict, MessageKey } from "./pt";

const some = (texts: Record<string, string>) => texts as unknown as Dict;
const RAID: MessageKey = "chat.alerts.detail.raidViewers";
const MONTHS = "chat.alerts.detail.months";

describe("buildI18n", () => {
  it("shows the key of a missing text instead of taking the page down", () => {
    const { t, tp } = buildI18n("en", some({}));
    expect(t(RAID, { n: 42 })).toBe(RAID);
    expect(tp(MONTHS, 3)).toBe(MONTHS);
  });

  it("asks the page around it for the texts a part does not have", () => {
    const page = buildI18n(
      "en",
      some({ [RAID]: "{n} viewers", [MONTHS + ".other"]: "{count} months" }),
    );
    const { t, tp } = buildI18n("en", some({}), page);
    expect(t(RAID, { n: 42 })).toBe("42 viewers");
    expect(tp(MONTHS, 3)).toBe("3 months");
  });
});
