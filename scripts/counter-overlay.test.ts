import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.useRealTimers();
});

/** The few DOM calls the page makes, with real parent and order bookkeeping. */
class Node {
  className = "";
  textContent = "";
  dataset: Record<string, string> = {};
  children: Node[] = [];
  parent: Node | null = null;
  inserted = 0;
  setAttribute() {}
  remove() {
    if (!this.parent) return;
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  insertBefore(node: Node, before: Node | null) {
    node.remove();
    const at = before ? this.children.indexOf(before) : this.children.length;
    this.children.splice(at, 0, node);
    node.parent = this;
    node.inserted++;
  }
  appendChild(node: Node) {
    this.insertBefore(node, null);
  }
  append(...nodes: Node[]) {
    for (const node of nodes) this.appendChild(node);
  }
  replaceWith(node: Node) {
    this.parent!.insertBefore(node, this);
    this.remove();
  }
}

type Socket = {
  onmessage?: (event: { data: string }) => void;
  onclose?: () => void;
};

function page() {
  vi.useFakeTimers();
  const list = new Node();
  const body = new Node();
  const sockets: Socket[] = [];
  const source = readFileSync("src-tauri/assets/counter-overlay.html", "utf8")
    .split("<script>")[1]
    .split("</script>")[0];
  runInNewContext(source, {
    document: {
      body,
      getElementById: () => list,
      createElement: () => new Node(),
      createElementNS: () => new Node(),
    },
    location: { host: "127.0.0.1:7393" },
    setTimeout,
    WebSocket: class {
      constructor() {
        sockets.push(this);
      }
      close() {}
    },
  });
  const latest = () => sockets[sockets.length - 1]!;
  return {
    body,
    list,
    sockets,
    show: (counters: unknown[], position = "top-right", scale = "md") =>
      latest().onmessage!({
        data: JSON.stringify({ position, scale, counters }),
      }),
    close: () => latest().onclose!(),
    names: () => list.children.map((box) => box.children[1]!.textContent),
    values: () =>
      list.children.map((box) => {
        const { textContent, className } = box.children[2]!;
        return [textContent, className];
      }),
  };
}

const deaths = { id: "k_d", name: "Deaths", icon: "skull", value: 27 };
const wins = { id: "k_w", name: "Wins", icon: "trophy", value: 3 };

it("jumps only when a number changes", () => {
  const overlay = page();
  overlay.show([deaths, wins], "bottom-left", "lg");
  expect(overlay.body.dataset).toEqual({
    position: "bottom-left",
    scale: "lg",
  });
  expect(overlay.values()).toEqual([
    ["27", "value"],
    ["3", "value"],
  ]);
  overlay.show([{ ...deaths, value: 28 }, wins]);
  expect(overlay.values()).toEqual([
    ["28", "value changed"],
    ["3", "value"],
  ]);
});

it("keeps the boxes in place while names, order and visibility change", () => {
  const overlay = page();
  overlay.show([deaths, wins]);
  const [first, second] = overlay.list.children;
  overlay.show([{ ...deaths, name: "Falls", icon: "flag" }, wins]);
  expect(overlay.names()).toEqual(["Falls", "Wins"]);
  expect([first!.inserted, second!.inserted]).toEqual([1, 1]);
  overlay.show([wins, deaths]);
  expect(overlay.names()).toEqual(["Wins", "Deaths"]);
  overlay.show([wins]);
  expect(overlay.list.children).toEqual([second]);
});

it("ignores a broken frame", () => {
  const overlay = page();
  overlay.show([deaths]);
  overlay.sockets[0]!.onmessage!({ data: "{ broken" });
  expect(overlay.names()).toEqual(["Deaths"]);
});

it("keeps the number while Corneta is away and picks up the new one", () => {
  const overlay = page();
  overlay.show([deaths]);
  overlay.close();
  expect(overlay.values()).toEqual([["27", "value"]]);
  vi.advanceTimersByTime(600);
  expect(overlay.sockets).toHaveLength(2);
  overlay.show([{ ...deaths, value: 28 }]);
  expect(overlay.values()).toEqual([["28", "value changed"]]);
});
