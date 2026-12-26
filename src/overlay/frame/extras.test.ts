import { expect, it } from "vitest";
import { FakeElement } from "../fakeDom";
import { trackExtras } from "./extras";

const named = (name: string) =>
  Object.assign(new FakeElement(), { className: name });
const names = (log: FakeElement) =>
  log.nodes.map((node) =>
    node instanceof FakeElement ? node.className : `"${node.textContent}"`,
  );
const real = (nodes: Iterable<unknown>) => nodes as Iterable<Node>;
const line = (node: unknown) => node as ChildNode;

/** A theme that puts a bar before every message but the first one. */
function chatWithBars(messages: number) {
  const log = new FakeElement();
  log.append(named("title"), "\n");
  const extras = trackExtras();
  extras.know(real(log.childNodes));
  const lines = Array.from({ length: messages }, (_, i) => {
    const message = named(`m${i}`);
    extras.know(real([message]));
    if (i) log.append(named(`bar${i}`));
    log.append(message);
    return message;
  });
  return { log, extras, lines };
}

it("leaves nothing behind when the lines go, however many there were", () => {
  const { log, extras, lines } = chatWithBars(40);
  for (const gone of lines.slice(0, 38)) extras.takeAway(line(gone));
  expect(names(log)).toEqual(["title", '"\n"', "bar38", "m38", "bar39", "m39"]);
  for (const gone of lines.slice(38)) extras.takeAway(line(gone));
  expect(names(log)).toEqual(["title", '"\n"']);
});

it("only takes what belongs to the line that goes", () => {
  const { log, extras, lines } = chatWithBars(3);
  extras.takeAway(line(lines[1]));
  expect(names(log)).toEqual(["title", '"\n"', "m0", "bar2", "m2"]);
});

it("copes with a line that the theme already took away", () => {
  const { log, extras, lines } = chatWithBars(2);
  lines[0]!.remove();
  extras.takeAway(line(lines[0]));
  expect(names(log)).toEqual(["title", '"\n"', "bar1", "m1"]);
});
