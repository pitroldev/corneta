import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toast, useToasts } from "../../lib/toast";
import { lookNotice } from "./lookNotice";

const said = () => useToasts.getState().toasts.map((item) => item.message);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
});

test("the way back is always the one of what was done last", () => {
  const back = vi.fn();
  const again = vi.fn();
  toast.error("OBS closed");
  lookNotice("left as it was", "Undo", back);
  lookNotice("on air", "Undo", again);
  expect(said()).toEqual(["OBS closed", "on air"]);
  useToasts.getState().toasts[1].action?.onClick();
  expect(back).not.toHaveBeenCalled();
  expect(again).toHaveBeenCalledOnce();
});

test("one that already left takes nothing else with it", () => {
  lookNotice("left as it was", "Undo", () => {});
  vi.runAllTimers();
  toast.info("saved");
  lookNotice("on air", "Undo", () => {});
  expect(said()).toEqual(["saved", "on air"]);
});
