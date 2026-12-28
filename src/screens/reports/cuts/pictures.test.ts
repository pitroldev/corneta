import { describe, expect, it, vi } from "vitest";
import { createPictureTaker } from "./pictures";

const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

function studio() {
  const taken: string[] = [];
  let finish: (() => void) | undefined;
  let fail: ((reason: Error) => void) | undefined;
  let busy = 0;
  let most = 0;
  const release = vi.fn(async () => {});
  const taker = createPictureTaker({
    release,
    take: (path, seconds, signal) => {
      taken.push(`${path}@${seconds}`);
      most = Math.max(most, ++busy);
      return new Promise<string>((resolve, reject) => {
        const end = (then: () => void) => () => {
          busy--;
          then();
        };
        finish = end(() => resolve(`picture of ${path}@${seconds}`));
        fail = (reason) => end(() => reject(reason))();
        signal.addEventListener(
          "abort",
          end(() => reject(signal.reason)),
        );
      });
    },
  });
  return {
    taker,
    taken,
    release,
    most: () => most,
    async finish() {
      finish?.();
      await settle();
    },
    async fail() {
      fail?.(new Error("broken"));
      await settle();
    },
  };
}

const calm = () => new AbortController().signal;

describe("taking pictures out of a recording", () => {
  it("takes one at a time, ends the open file first and lets go of it when done", async () => {
    const { taker, taken, release, most, finish } = studio();
    const pictures = [
      taker.read("a", 1, calm()),
      taker.read("b", 1, calm()),
      taker.read("a", 2, calm()),
    ];
    expect(taken).toEqual(["a@1"]);
    await finish();
    expect(taken).toEqual(["a@1", "a@2"]);
    await finish();
    expect(release).not.toHaveBeenCalled();
    await finish();
    expect(taken).toEqual(["a@1", "a@2", "b@1"]);
    expect(await Promise.all(pictures)).toEqual([
      "picture of a@1",
      "picture of b@1",
      "picture of a@2",
    ]);
    expect(most()).toBe(1);
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("does not take the same picture twice", async () => {
    const { taker, taken, finish } = studio();
    const both = [taker.read("a", 1, calm()), taker.read("a", 1, calm())];
    expect(taker.peek("a", 1)).toBeUndefined();
    await finish();
    expect(await Promise.all(both)).toEqual([
      "picture of a@1",
      "picture of a@1",
    ]);
    expect(taker.peek("a", 1)).toBe("picture of a@1");
    expect(taken).toHaveLength(1);
  });

  it("waits while something else needs the disk, and goes on after", async () => {
    const { taker, taken, finish } = studio();
    const first = taker.hold();
    const second = taker.hold();
    const picture = taker.read("a", 1, calm());
    first();
    first();
    await settle();
    expect(taken).toEqual([]);
    second();
    await settle();
    expect(taken).toEqual(["a@1"]);
    await finish();
    expect(await picture).toBe("picture of a@1");
  });

  it("skips what nobody wants anymore and survives a file that does not open", async () => {
    const { taker, taken, release, fail, finish } = studio();
    const scrolled = new AbortController();
    const broken = taker.read("a", 1, calm());
    const unwanted = taker.read("a", 2, scrolled.signal);
    const wanted = taker.read("b", 1, calm());
    broken.catch(() => {});
    unwanted.catch(() => {});
    scrolled.abort();
    await fail();
    await expect(broken).rejects.toThrow("broken");
    await expect(unwanted).rejects.toThrow();
    expect(release).toHaveBeenCalledTimes(1);
    expect(taken).toEqual(["a@1", "b@1"]);
    await finish();
    expect(await wanted).toBe("picture of b@1");
  });

  it("stops at once and lets go of the file when the screen closes", async () => {
    const { taker, taken, release } = studio();
    const open = taker.read("a", 1, calm());
    const waiting = taker.read("a", 2, calm());
    open.catch(() => {});
    waiting.catch(() => {});
    taker.dispose();
    await settle();
    await expect(open).rejects.toThrow();
    await expect(waiting).rejects.toThrow();
    await expect(taker.read("a", 3, calm())).rejects.toThrow();
    expect(taken).toEqual(["a@1"]);
    expect(release).toHaveBeenCalledTimes(1);
  });
});
