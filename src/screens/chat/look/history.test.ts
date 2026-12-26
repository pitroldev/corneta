import { describe, expect, it } from "vitest";
import { defaultConfig } from "../../../lib/factory";
import type { AppSettings } from "../../../lib/types";
import {
  NOTHING,
  record,
  redo,
  stepOf,
  undo,
  type Past,
  type Patch,
} from "./history";

/** Settings and their past, moving together as the editor moves them. */
function editing() {
  let settings: AppSettings = defaultConfig().settings;
  let past: Past = NOTHING;
  const apply = (patch: Patch) => (settings = { ...settings, ...patch });
  return {
    steps: () => [past.done.length, past.undone.length],
    size: () => settings.overlayChatSize,
    max: () => settings.overlayChatMax,
    change(patch: Patch, at: number, group?: string) {
      past = record(past, stepOf(settings, patch, group, at));
      apply(patch);
    },
    travel(move: typeof undo) {
      const found = move(past);
      if (!found) return false;
      past = found[0];
      apply(found[1]);
      return true;
    },
  };
}

describe("undoing in the style editor", () => {
  it("goes back and forth one change at a time", () => {
    const editor = editing();
    const [size, max] = [editor.size(), editor.max()];
    editor.change({ overlayChatSize: 30 }, 0);
    editor.change({ overlayChatMax: 5 }, 5000);
    editor.travel(undo);
    expect([editor.size(), editor.max()]).toEqual([30, max]);
    editor.travel(undo);
    expect(editor.size()).toBe(size);
    expect(editor.travel(undo)).toBe(false);
    editor.travel(redo);
    editor.travel(redo);
    expect([editor.size(), editor.max()]).toEqual([30, 5]);
    expect(editor.travel(redo)).toBe(false);
  });

  it("counts a quick drag of one control as a single change", () => {
    const editor = editing();
    const size = editor.size();
    for (let i = 0; i < 20; i++)
      editor.change({ overlayChatSize: 20 + i }, i * 100, "size");
    editor.change({ overlayChatMax: 5 }, 2000, "max");
    editor.change({ overlayChatSize: 48 }, 9000, "size");
    expect(editor.steps()).toEqual([3, 0]);
    editor.travel(undo);
    editor.travel(undo);
    expect(editor.size()).toBe(39);
    editor.travel(undo);
    expect(editor.size()).toBe(size);
  });

  it("does not join a new change to one that was undone and done again", () => {
    const editor = editing();
    editor.change({ overlayChatSize: 30 }, 0, "size");
    editor.travel(undo);
    editor.travel(redo);
    editor.change({ overlayChatSize: 31 }, 100, "size");
    editor.travel(undo);
    expect(editor.size()).toBe(30);
  });

  it("forgets what was undone once something new is changed", () => {
    const editor = editing();
    editor.change({ overlayChatSize: 30 }, 0, "size");
    editor.travel(undo);
    editor.change({ overlayChatSize: 31 }, 100, "size");
    expect(editor.steps()).toEqual([1, 0]);
  });

  it("keeps a limited past", () => {
    const editor = editing();
    for (let i = 0; i < 150; i++)
      editor.change({ overlayChatSize: i }, i * 5000);
    expect(editor.steps()).toEqual([100, 0]);
  });
});
