import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closedByEscape, toast, UNDO_MS, useToasts } from "./toast";

const shown = () => useToasts.getState().toasts;
const press = () => useToasts.getState().act(shown()[0].id);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  for (const { id } of shown()) useToasts.getState().dismiss(id);
  vi.useRealTimers();
});

it("lets whoever showed a notice take it away early", () => {
  const id = toast.info("Press it again", 5_000);
  vi.advanceTimersByTime(4_999);
  expect(shown().map((item) => item.id)).toEqual([id]);
  useToasts.getState().dismiss(id!);
  expect(shown()).toEqual([]);

  for (const name of ["One", "Two", "Three"]) toast.undo(name, "Undo", vi.fn());
  expect(toast.info("Press it again")).toBeNull();
});

it("always has room for an error", () => {
  const said = () => shown().map(({ message }) => message);
  const names = ["One", "Two", "Three"];
  for (const name of names) toast.errorAction(name, "Open folder", vi.fn());
  toast.success("Saved");
  expect(said()).toEqual(names);
  toast.error("The folder is not there");
  expect(said()).toEqual(["Two", "Three", "The folder is not there"]);
  vi.runAllTimers();

  // None of these can give its place away.
  for (const show of [toast.stuck, toast.undo]) {
    for (const name of names) show(name, "Press", vi.fn());
    expect(toast.success("Saved")).toBeNull();
    toast.error("The folder is not there");
    expect(said()).toEqual([...names, "The folder is not there"]);
    // One more takes the place of the last one, which had nothing to press.
    toast.error("The disk is full");
    expect(said()).toEqual([...names, "The disk is full"]);
    for (const { id } of shown()) useToasts.getState().dismiss(id);
  }
});

it("keeps a way back that failed until someone answers, whatever comes after", () => {
  const again = vi.fn();
  for (const name of ["One", "Two", "Three"]) toast.stuck(name, "Undo", again);
  toast.success("Saved");
  toast.undo("Four", "Undo", vi.fn());
  const said = () => shown().map(({ message }) => message);
  expect(said()).toEqual(["One", "Two", "Three", "Four"]);
  const [{ id }] = shown();
  useToasts.getState().pause(id);
  useToasts.getState().resume(id);
  vi.advanceTimersByTime(UNDO_MS * 1_000);
  expect(said()).toEqual(["One", "Two", "Three"]);
  expect(closedByEscape(shown())).toBeUndefined();
  press();
  expect(again).toHaveBeenCalledOnce();
  expect(shown()).toHaveLength(2);
});

describe("undo", () => {
  /** Deletes something and answers the two ways it can end. */
  const remove = (message: string, list?: string, at?: number) => {
    const bringBack = vi.fn();
    const forGood = vi.fn();
    toast.deleted({ message, bringBack, forGood, list, at }, "Undo");
    return { bringBack, forGood };
  };
  const said = () => shown().map(({ message, more }) => [message, more ?? 0]);

  it("deletes for good only once the time to change one's mind is over", () => {
    const { bringBack, forGood } = remove("Deleted");
    vi.advanceTimersByTime(UNDO_MS - 1);
    expect(forGood).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(forGood).toHaveBeenCalledOnce();
    expect(bringBack).not.toHaveBeenCalled();
    expect(shown()).toEqual([]);
  });

  it("brings it back and never deletes it later", () => {
    const { bringBack, forGood } = remove("Deleted");
    press();
    expect(shown()).toEqual([]);
    vi.advanceTimersByTime(UNDO_MS * 2);
    expect(bringBack).toHaveBeenCalledOnce();
    expect(forGood).not.toHaveBeenCalled();
  });

  it("takes closing the notice as an answer", () => {
    const { forGood } = remove("Deleted");
    useToasts.getState().dismiss(shown()[0].id);
    expect(forGood).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(UNDO_MS);
    expect(forGood).toHaveBeenCalledOnce();
  });

  it("waits as long as someone is on it", () => {
    const { forGood } = remove("Deleted");
    vi.advanceTimersByTime(UNDO_MS - 1_000);
    useToasts.getState().pause(shown()[0].id);
    vi.advanceTimersByTime(UNDO_MS);
    expect(forGood).not.toHaveBeenCalled();
    useToasts.getState().resume(shown()[0].id);
    vi.advanceTimersByTime(1_500);
    expect(forGood).toHaveBeenCalledOnce();
  });

  it("keeps its time when the clock of the computer is set", () => {
    const { forGood } = remove("Deleted");
    vi.advanceTimersByTime(1_000);
    for (const hours of [2, -4]) {
      vi.setSystemTime(Date.now() + hours * 3_600_000);
      useToasts.getState().pause(shown()[0].id);
      vi.advanceTimersByTime(UNDO_MS);
      useToasts.getState().resume(shown()[0].id);
    }
    vi.advanceTimersByTime(UNDO_MS - 1_001);
    expect(forGood).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(forGood).toHaveBeenCalledOnce();
  });

  it("gives everything deleted its ten seconds, however many there are", () => {
    const all = ["One", "Two", "Three", "Four", "Five"].map((name) => {
      vi.advanceTimersByTime(UNDO_MS - 1);
      return remove(name);
    });
    expect(said()).toEqual([["Five", 4]]);
    vi.advanceTimersByTime(UNDO_MS - 1);
    for (const { forGood } of all) expect(forGood).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    for (const { forGood } of all) expect(forGood).toHaveBeenCalledOnce();
    expect(shown()).toEqual([]);
  });

  it("brings the last one back first and stays for the others", () => {
    const one = remove("One");
    const two = remove("Two");
    const three = remove("Three");
    const { id } = shown()[0];
    vi.advanceTimersByTime(UNDO_MS - 1);
    press();
    expect(three.bringBack).toHaveBeenCalledOnce();
    expect(said()).toEqual([["Two", 1]]);
    // The same notice, so the keyboard stays on its button.
    expect(shown()[0].id).toBe(id);

    vi.advanceTimersByTime(UNDO_MS - 1);
    press();
    expect(two.bringBack).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(UNDO_MS);
    expect(one.bringBack).not.toHaveBeenCalled();
    expect(one.forGood).toHaveBeenCalledOnce();
    for (const { forGood } of [two, three])
      expect(forGood).not.toHaveBeenCalled();
  });

  it("goes by when each one was asked for, not by when the disk answered", () => {
    const [one, two, three] = [1_000, 3_000, 2_000].map((at) =>
      remove(`${at}`, undefined, at),
    );
    expect(said()).toEqual([["3000", 2]]);
    press();
    expect(said()).toEqual([["2000", 1]]);
    press();
    expect(said()).toEqual([["1000", 0]]);
    expect(two.bringBack).toHaveBeenCalledBefore(three.bringBack);
    expect(one.bringBack).not.toHaveBeenCalled();
  });

  it("tells what stays for as long as its deletion can come back", () => {
    const remove = (message: string, notes: string[]) =>
      toast.deleted({ message, notes, bringBack: vi.fn() }, "Undo");
    const notes = () => shown()[0].notes;
    remove("One", ["In E:"]);
    expect(notes()).toEqual(["In E:"]);
    remove("Two", []);
    remove("Three", ["In E:", "In F:"]);
    expect(notes()).toEqual(["In E:", "In F:"]);
    press();
    expect(notes()).toEqual(["In E:"]);
    press();
    press();
    expect(shown()).toEqual([]);
  });

  it("is never what Escape closes, which would end the way back", () => {
    remove("Deleted");
    toast.undo("Name removed", "Undo", vi.fn());
    expect(closedByEscape(shown())).toBeUndefined();
    toast.success("Saved");
    toast.error("No network");
    expect(closedByEscape(shown())?.message).toBe("No network");
  });

  it("starts again under the mouse, and only leaves after it", () => {
    remove("One");
    const { forGood } = remove("Two");
    useToasts.getState().pause(shown()[0].id);
    press();
    vi.advanceTimersByTime(UNDO_MS * 3);
    expect(said()).toEqual([["One", 0]]);
    useToasts.getState().resume(shown()[0].id);
    vi.advanceTimersByTime(UNDO_MS - 1);
    expect(shown()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(shown()).toEqual([]);
    expect(forGood).not.toHaveBeenCalled();
  });

  it("can offer again what could not be brought back", () => {
    const { forGood } = remove("One");
    const again = () => toast.deleted({ message: "Two", bringBack }, "Undo");
    const bringBack = vi.fn(again);
    again();
    press();
    expect(bringBack).toHaveBeenCalledOnce();
    expect(said()).toEqual([["Two", 1]]);
    expect(forGood).not.toHaveBeenCalled();
  });

  it("is not pushed out by the notices that come after", () => {
    const { forGood } = remove("Deleted");
    for (const name of ["One", "Two", "Three"])
      toast.undo(name, "Undo", vi.fn());
    toast.success("Saved");
    expect(said()).toEqual([
      ["Deleted", 0],
      ["One", 0],
      ["Two", 0],
      ["Three", 0],
    ]);
    expect(forGood).not.toHaveBeenCalled();
  });

  it("ends early for the first one deleted from a list when its place is taken", () => {
    const deaths = remove("Deaths", "counters");
    const live = remove("Live");
    const wins = remove("Wins", "counters");
    expect(toast.leaving("counters")).toBe(2);
    toast.placeTaken("counters");
    expect(deaths.forGood).toHaveBeenCalledOnce();
    expect(said()).toEqual([["Wins", 1]]);
    toast.placeTaken("counters");
    toast.placeTaken("counters");
    expect(wins.forGood).toHaveBeenCalledOnce();
    expect(said()).toEqual([["Live", 0]]);
    expect(live.forGood).not.toHaveBeenCalled();
    toast.placeTaken("counters");
    press();
    expect(live.bringBack).toHaveBeenCalledOnce();
    expect(shown()).toEqual([]);
  });
});
