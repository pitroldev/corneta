import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ChatMessage } from "../../lib/types";
import { CHAT_PLATFORMS } from "../../platforms";
import { FakeElement, fakePage } from "../fakeDom";
import { chatOptions, highlightOptions } from "../settings";
import type { OwnCode } from "../saved";
import type { Frame } from "./frame";
import type { Order, Scene } from "./protocol";
import { createStands } from "./stands";
import { createCodedChat, createCodedHighlight } from "./views";

interface Opened extends Frame {
  orders: Order[];
  open: boolean;
  hidden(): boolean;
  /** What the page says once it is done with something. */
  says(did: "start" | "show" | "leave"): void;
}
const opened: Opened[] = [];
vi.mock("./frame", async (original) => ({
  ...(await original<typeof import("./frame")>()),
  openFrame() {
    const box = new FakeElement();
    const frame: Opened = {
      box: box as unknown as HTMLIFrameElement,
      orders: [],
      open: true,
      send: (order) => void frame.orders.push(order),
      hear() {},
      close: () => void (frame.open = false),
      hidden: () => box.style.visibility === "hidden",
      says: (did) => frame.hear({ did }),
    };
    opened.push(frame);
    return frame;
  },
}));

beforeEach(() => {
  opened.length = 0;
  fakePage();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const setting = { host: null as unknown as HTMLElement, lang: "en" } as const;
const [platform] = CHAT_PLATFORMS;
const message = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  platform: platform!,
  source: "channel",
  author: "viewer",
  text: `text ${id}`,
  fragments: [],
  badges: [],
  ts: Date.now(),
  ...over,
});
const code = (page: OwnCode["html"]) =>
  ({ use: "html", html: { html: "<p>{message}</p>", ...page } }) as const;
const saidTo = (frame: Opened) =>
  frame.orders.flatMap((order) =>
    order.do === "lines" ? order.lines.map(({ message: { id } }) => id) : [],
  );
const sceneOf = (frame: Opened) =>
  (frame.orders[0] as { scene: Scene } | undefined)?.scene;

function chat(page: OwnCode["html"] = {}, more = {}) {
  const view = createCodedChat(setting);
  const style = (page: OwnCode["html"], more = {}) =>
    view.style(chatOptions({ overlayCode: { chat: code(page) }, ...more }));
  style(page, more);
  return { ...view, style };
}

it("keeps the page that is up until the one with the new code is ready", () => {
  const view = chat();
  const [first] = opened;
  first!.says("start");
  view.push(message("a"));
  view.style({ html: "<b>{message}</b>" });
  const [, second] = opened;
  expect([first!.open, second!.hidden()]).toEqual([true, true]);
  // Whatever comes in the meantime goes to both.
  view.push(message("b"));
  expect(saidTo(first!)).toEqual(["a", "b"]);
  expect(saidTo(second!)).toEqual(["a", "b"]);
  second!.says("start");
  expect([first!.open, second!.hidden()]).toEqual([false, false]);
  expect(sceneOf(second!)?.html).toBe("<b>{message}</b>");
});

it("changes the clothes of a page without starting it over", () => {
  const view = chat();
  opened[0]!.says("start");
  view.style({ css: "p{}" });
  view.style({ css: "p{}" }, { overlayLook: { accent: "#123456" } });
  expect(opened).toHaveLength(1);
  const dresses = opened[0]!.orders.filter(({ do: what }) => what === "dress");
  expect(dresses).toHaveLength(2);
  expect(dresses[1]).toMatchObject({
    dress: { css: "p{}", wear: { accent: "#123456" } },
  });
});

it("gives up on a page that did not even start when the code changes again", () => {
  const view = chat();
  opened[0]!.says("start");
  view.style({ js: "1" });
  view.style({ js: "2" });
  expect(opened.map(({ open }) => open)).toEqual([true, false, true]);
  // A late answer of the one that is gone changes nothing.
  opened[1]!.says("start");
  expect(opened[0]!.open).toBe(true);
  opened[2]!.says("start");
  expect(opened.map(({ open }) => open)).toEqual([false, false, true]);
});

it("tells the page which lines are gone and why, and filters like Corneta", () => {
  const view = chat(
    {},
    { overlayChatHideBots: true, overlayChatHiddenNames: ["ana"] },
  );
  const [page] = opened;
  view.push(message("a", { authorId: "7" }));
  view.push(message("b", { author: "Ana" }));
  view.push(message("a"));
  view.push(message("c"));
  expect(saidTo(page!)).toEqual(["a", "c"]);
  const event = {
    platform: platform!,
    source: "channel",
    scope: "user" as const,
    authorId: "7",
  };
  view.remove(event);
  const last = page!.orders[page!.orders.length - 1];
  expect(last).toEqual({ do: "drop", keys: [0], event });
  view.reset();
  expect(page!.orders[page!.orders.length - 1]).toMatchObject({ do: "drop" });
});

it("opens again with the lines another filter lets in", () => {
  const view = chat({}, { overlayChatHiddenNames: ["ana"] });
  opened[0]!.says("start");
  view.push(message("a"));
  view.push(message("b", { author: "Ana" }));
  view.style({});
  expect(saidTo(opened[1]!)).toEqual(["a", "b"]);
});

it("brings the lines back after showing how they leave", () => {
  const view = chat();
  const [page] = opened;
  page!.says("start");
  view.push(message("a"));
  view.exit();
  expect(page!.orders[page!.orders.length - 1]).toEqual({ do: "leave" });
  page!.says("leave");
  vi.advanceTimersByTime(1000);
  expect(page!.orders[page!.orders.length - 1]).toMatchObject({
    do: "lines",
    lines: [{ message: { id: "a" }, still: false }],
  });
});

it("keeps a page ready for the next thing to show", () => {
  const coded = highlightOptions({
    overlayCode: { highlight: code({}) },
  }).coded!;
  const stands = createStands("highlight", setting);
  stands.keepReady(true);
  expect(opened.map((frame) => frame.hidden())).toEqual([true]);
  const stand = stands.raise(coded, {
    do: "highlight",
    message: message("a"),
  });
  expect(opened).toHaveLength(1);
  expect(opened[0]!.hidden()).toBe(false);
  expect(stand.dress({ ...coded, page: { ...coded.page, css: "p{}" } })).toBe(
    true,
  );
  expect(stand.dress({ ...coded, page: { ...coded.page, js: "1" } })).toBe(
    false,
  );
  stand.close();
  expect(opened.map(({ open }) => open)).toEqual([false, true]);
  stands.keepReady(false);
  expect(opened.map(({ open }) => open)).toEqual([false, false]);
});

it("does not wait forever for a page to go", async () => {
  const coded = highlightOptions({
    overlayCode: { highlight: code({}) },
  }).coded!;
  const stand = createStands("highlight", setting).raise(coded, {
    do: "highlight",
    message: message("a"),
  });
  const gone = vi.fn();
  void stand.leave().then(gone);
  await vi.advanceTimersByTimeAsync(1000);
  expect(gone).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(gone).toHaveBeenCalled();
  expect(opened[0]!.open).toBe(false);
});

it("shows a highlight for as long as it was asked to, in one page at a time", async () => {
  const view = createCodedHighlight(setting);
  view.style(highlightOptions({ overlayCode: { highlight: code({}) } }));
  const up = () =>
    opened.filter((frame) => frame.open && !frame.hidden()).length;
  view.show(message("a"), 5000);
  opened[0]!.says("show");
  view.show(message("b"), 5000);
  expect(up()).toBe(2);
  opened[1]!.says("show");
  await vi.advanceTimersByTimeAsync(10);
  expect(up()).toBe(1);
  await vi.advanceTimersByTimeAsync(5000);
  opened[1]!.says("leave");
  await vi.advanceTimersByTimeAsync(10);
  expect(up()).toBe(0);
});
