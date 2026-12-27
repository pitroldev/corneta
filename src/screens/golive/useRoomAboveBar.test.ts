import { describe, expect, it } from "vitest";
import { roomAboveBar } from "./useRoomAboveBar";

const page = { page: 763, padding: 32, bar: 104 };

describe("roomAboveBar", () => {
  it("ends the chat above the live bar when it sits beside the platforms", () => {
    const { height, bottom } = roomAboveBar({
      ...page,
      top: 120,
      beside: true,
    });
    expect(120 + height).toBeLessThan(page.page - page.bar);
    // Sticky offsets start inside the padding, so both ends agree on the same line.
    expect(page.page - page.padding - bottom).toBe(120 + height);
  });

  it("grows with a tall window only beside the platforms", () => {
    const tall = { ...page, page: 1400, top: 120 };
    expect(roomAboveBar({ ...tall, beside: true }).height).toBe(1164);
    expect(roomAboveBar({ ...tall, beside: false }).height).toBe(448);
  });

  it("keeps room to read and write when the platforms fill the page", () => {
    const crowded = roomAboveBar({ ...page, top: 700, beside: false });
    expect(crowded.height).toBe(208);
    expect(page.page - page.padding - crowded.bottom).toBeLessThan(
      page.page - page.bar,
    );
  });
});
