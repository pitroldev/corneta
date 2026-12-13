import { it, expect } from "vitest";
import { preflight } from "./preflight";
const slice = { path: "x.mp4", startMs: 0, endMs: 600000 };
const clip = { slug: "one", slices: [slice] };
it("partitions long plans, rejects excess parts and reserves working space", () => {
  expect(preflight([clip]).required).toBe(1168435456);
  expect(preflight(Array(100).fill(clip)).batches).toBe(1);
  expect(preflight(Array(101).fill(clip)).batches).toBe(2);
  expect(
    preflight([{ ...clip, slices: Array(24).fill(slice) }]).invalid,
  ).toBeUndefined();
  expect(
    preflight([{ ...clip, slices: Array(25).fill(slice) }]).invalid?.slug,
  ).toBe("one");
});
