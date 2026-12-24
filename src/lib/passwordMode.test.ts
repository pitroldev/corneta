import { expect, it, vi } from "vitest";
import { leavePasswordMode } from "./passwordMode";

const element = (type?: string) => ({ type, matches: () => !!type });

function setup() {
  const listeners = new Map<string, (event: unknown) => void>();
  let changePage = () => {};
  const observer = { observe: vi.fn(), disconnect: vi.fn() };
  vi.stubGlobal(
    "MutationObserver",
    class {
      constructor(callback: () => void) {
        changePage = callback;
      }
      observe = observer.observe;
      disconnect = observer.disconnect;
    },
  );
  const caret = vi.fn();
  const selection = { type: "None", collapse: caret };
  const rest = { style: {}, firstChild: "text" };
  const body = { ...element(), append: vi.fn() };
  const page = {
    body,
    activeElement: body as ReturnType<typeof element>,
    createElement: () => rest,
    getSelection: () => selection,
    addEventListener: (name: string, listener: unknown) =>
      listeners.set(name, listener as (event: unknown) => void),
  };
  leavePasswordMode(page as unknown as Document);
  expect(body.append).toHaveBeenCalledExactlyOnceWith(rest);
  return {
    page,
    caret,
    selection,
    observer,
    focus(target: ReturnType<typeof element>) {
      page.activeElement = target;
      listeners.get("focus")!({ target });
    },
    loseFocus: () => listeners.get("focusout")!({}),
    changePage: () => changePage(),
  };
}

it("moves the caret away when a password field loses the focus", () => {
  const { page, caret, observer, focus, loseFocus } = setup();
  focus(element("password"));
  page.activeElement = page.body;
  loseFocus();
  expect(caret).toHaveBeenCalledExactlyOnceWith("text");
  expect(observer.disconnect).toHaveBeenCalledOnce();
});

it("does the same when the field leaves the page with the focus", () => {
  const { page, caret, selection, focus, changePage } = setup();
  focus(element("password"));
  selection.type = "Caret";
  changePage();
  expect(caret).not.toHaveBeenCalled();
  page.activeElement = page.body;
  changePage();
  expect(caret).toHaveBeenCalledExactlyOnceWith("text");
});

it("moves the caret again when the focus goes on to something without text", () => {
  const { page, caret, focus, changePage } = setup();
  focus(element("password"));
  page.activeElement = page.body;
  changePage();
  focus(element());
  expect(caret).toHaveBeenCalledTimes(2);
});

it("leaves what the person selected", () => {
  const { page, caret, selection, focus, loseFocus } = setup();
  focus(element("password"));
  page.activeElement = page.body;
  loseFocus();
  selection.type = "Range";
  focus(element());
  expect(caret).toHaveBeenCalledOnce();
});

it("leaves the caret in a field that only waits for its window", () => {
  const { page, caret, observer, focus, loseFocus } = setup();
  focus(element("password"));
  loseFocus();
  expect(caret).not.toHaveBeenCalled();
  expect(observer.disconnect).not.toHaveBeenCalled();
  page.activeElement = page.body;
  loseFocus();
  expect(caret).toHaveBeenCalledOnce();
});

it("leaves the caret to the next text field", () => {
  const { page, caret, focus, loseFocus, changePage } = setup();
  focus(element("password"));
  focus(element("text"));
  changePage();
  page.activeElement = page.body;
  loseFocus();
  focus(element());
  expect(caret).not.toHaveBeenCalled();
});

it("ignores fields that are not passwords", () => {
  const { page, caret, observer, focus, loseFocus } = setup();
  focus(element("text"));
  page.activeElement = page.body;
  loseFocus();
  expect(observer.observe).not.toHaveBeenCalled();
  expect(caret).not.toHaveBeenCalled();
});
