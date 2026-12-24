import { afterEach, expect, it, vi } from "vitest";
import { undoKeys } from "./undoKeys";

const execCommand = vi.fn();
vi.stubGlobal("document", { execCommand });
afterEach(() => execCommand.mockClear());

function press(key: string, extra: Record<string, unknown> = {}) {
  const event = {
    key,
    ctrlKey: true,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    defaultPrevented: false,
    target: { matches: (selector: string) => selector.includes("input") },
    preventDefault: vi.fn(),
    ...extra,
  };
  undoKeys(event as unknown as KeyboardEvent);
  expect(event.preventDefault).toHaveBeenCalledTimes(
    execCommand.mock.calls.length,
  );
  return execCommand.mock.calls.flat();
}

it.each([
  ["z", {}, "undo"],
  ["Z", { shiftKey: true }, "redo"],
  ["y", {}, "redo"],
])("runs %s with %o in a text field", (key, extra, command) => {
  expect(press(key, extra)).toEqual([command]);
});

it.each([
  ["z", { ctrlKey: false }],
  ["z", { altKey: true }],
  ["z", { defaultPrevented: true }],
  ["z", { target: { matches: () => false } }],
  ["z", { target: {} }],
  ["x", {}],
])("leaves %s with %o alone", (key, extra) => {
  expect(press(key, extra)).toEqual([]);
});
