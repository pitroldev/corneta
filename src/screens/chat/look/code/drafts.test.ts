import { expect, it } from "vitest";
import type { OverlayCode } from "../../../../overlay/saved";
import { isDirty, merged, settled, type Drafts } from "./drafts";

const saved: OverlayCode = { chat: { use: "css", css: "a{}" } };
const drafts: Drafts = {
  chat: { use: "css", css: "b{}" },
  "alerts.tip": { use: "html", html: { html: "x" } },
};

it("shows the drafts over what is saved", () => {
  expect(merged(saved, drafts)).toEqual(drafts);
  expect(merged(saved, drafts, "alerts")).toEqual({
    ...saved,
    "alerts.tip": drafts["alerts.tip"],
  });
  expect(merged(saved, { chat: {} })).toEqual({});
  expect(merged(saved, {})).toBe(saved);
});

it("tells the drafts of each overlay apart", () => {
  expect(isDirty(saved, drafts)).toBe(true);
  expect(isDirty(saved, drafts, "alerts")).toBe(true);
  expect(isDirty(saved, drafts, "counter")).toBe(false);
  expect(isDirty(saved, { chat: { css: "a{}", use: "css", html: {} } })).toBe(
    false,
  );
  expect(settled(drafts, "alerts")).toEqual({ chat: drafts.chat });
  expect(settled(drafts)).toEqual({});
});
