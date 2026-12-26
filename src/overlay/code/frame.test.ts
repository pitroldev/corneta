import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeElement, fakePage } from "../fakeDom";
import { openFrame } from "./frame";

beforeEach(() => void fakePage());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("does not end with the call that hands the port over, so that a Mac knows who made it", () => {
  const listen = vi.spyOn(FakeElement.prototype, "addEventListener");
  const host = new FakeElement() as unknown as HTMLElement;
  const { box, close } = openFrame({ host, lang: "en" });
  const page = { postMessage: vi.fn(() => "given back") };
  Object.assign(box, { contentWindow: page });
  const loaded = listen.mock.calls.find(([type]) => type === "load")?.[1];
  const given = (loaded as unknown as () => unknown)();
  expect(page.postMessage).toHaveBeenCalledWith("corneta", "*", [
    expect.any(MessagePort),
  ]);
  expect(given).toBeUndefined();
  close();
});
