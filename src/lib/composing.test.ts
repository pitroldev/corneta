import { afterEach, expect, it, vi } from "vitest";
import {
  holdFormsWhileWriting,
  isComposing,
  keepFromSending,
} from "./composing";

afterEach(() => vi.unstubAllGlobals());

it("knows an Enter that only ends a character from one that sends the text", () => {
  expect(isComposing({ isComposing: true, keyCode: 13 })).toBe(true);
  // WebKit, on the Enter that accepts a word.
  expect(isComposing({ isComposing: false, keyCode: 229 })).toBe(true);
  expect(isComposing({ isComposing: false, keyCode: 13 })).toBe(false);
});

it("only holds back the Enter that accepts a word", () => {
  const press = (
    key: string,
    code: string,
    keyCode: number,
    isComposing = false,
  ) => {
    const preventDefault = vi.fn();
    keepFromSending({ key, code, keyCode, isComposing, preventDefault });
    return preventDefault.mock.calls.length > 0;
  };
  expect(press("Enter", "Enter", 229, true)).toBe(true);
  expect(press("Enter", "Enter", 229)).toBe(true);
  // Windows and Linux keep its name until the word is accepted.
  expect(press("Process", "Enter", 229, true)).toBe(true);
  expect(press("Unidentified", "NumpadEnter", 229)).toBe(true);
  expect(press("Enter", "Enter", 13)).toBe(false);
  expect(press("Process", "KeyA", 229, true)).toBe(false);
});

it("sends no form from a field where a character is still being written", async () => {
  const field = new EventTarget();
  const page = { activeElement: field as EventTarget | null };
  vi.stubGlobal("document", page);
  holdFormsWhileWriting(field);
  const sent = vi.fn();
  field.addEventListener("submit", sent);
  const tell = (type: string) =>
    field.dispatchEvent(new Event(type, { cancelable: true }));
  const nextTask = () => new Promise((resolve) => setTimeout(resolve));

  expect(tell("submit")).toBe(true);
  expect(sent).toHaveBeenCalledTimes(1);
  tell("compositionstart");
  expect(tell("submit")).toBe(false);
  // The Enter that ended it.
  tell("compositionend");
  expect(tell("submit")).toBe(false);
  expect(sent).toHaveBeenCalledTimes(1);
  await nextTask();
  expect(tell("submit")).toBe(true);
  expect(sent).toHaveBeenCalledTimes(2);

  // One syllable after another, with no time between them.
  tell("compositionstart");
  tell("compositionend");
  tell("compositionstart");
  await nextTask();
  expect(tell("submit")).toBe(false);
  // The field left the screen in the middle of it, and nothing said that the writing was over.
  page.activeElement = null;
  expect(tell("submit")).toBe(true);
  expect(sent).toHaveBeenCalledTimes(3);
});
