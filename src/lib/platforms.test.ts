import { describe, it, expect } from "vitest";
import {
  addressSource,
  PLATFORMS,
  PLATFORM_LIST,
  SETUP_PLATFORMS,
  STARTER_PLATFORMS,
  isVertical,
} from "./platforms";
import { en } from "./i18n/en";
import { pt } from "./i18n/pt";
import { INGEST_URL_RE } from "./validation";

const ids = PLATFORM_LIST.map((p) => p.id);

describe("destination catalog", () => {
  it("has unique ids and keeps the custom destination", () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(PLATFORMS.custom).toBeDefined();
  });

  it.each(ids)("%s has a valid recommended preset", (id) => {
    const p = PLATFORMS[id];
    expect(p.id).toBe(id);
    expect(p.name.length).toBeGreaterThan(0);
    expect(["rtmp", "rtmps"]).toContain(p.protocol);
    const r = p.recommended;
    expect(r.width).toBeGreaterThan(0);
    expect(r.height).toBeGreaterThan(0);
    expect(r.fps).toBeGreaterThan(0);
    expect(r.videoBitrateKbps).toBeGreaterThan(0);
    expect(r.audioBitrateKbps).toBeGreaterThan(0);
    expect(r.keyframeSec).toBeGreaterThan(0);
  });

  it.each(ids)("%s has a note and a tagline in both languages", (id) => {
    for (const dict of [pt, en] as Record<string, string>[]) {
      expect(dict[`core.platform.${id}.note`]).toBeTruthy();
      expect(dict[`core.platform.tagline.${id}`]).toBeTruthy();
    }
  });

  it("vertical platforms use portrait dimensions", () => {
    expect(isVertical("tiktok")).toBe(true);
    expect(isVertical("instagram")).toBe(true);
    expect(isVertical("twitch")).toBe(false);
  });

  it("setup offers every destination, the most common ones first", () => {
    expect(SETUP_PLATFORMS).toEqual([
      "twitch",
      "youtube",
      "kick",
      "facebook",
      "tiktok",
      "x",
      "instagram",
      "custom",
    ]);
  });

  it.each(
    SETUP_PLATFORMS.filter((id) => addressSource(PLATFORMS[id]) !== "streamer"),
  )("%s needs only a key in setup and says where it is", (id) => {
    expect(PLATFORMS[id].keyUrl).toBeTruthy();
    expect(INGEST_URL_RE.test(PLATFORMS[id].ingestUrl)).toBe(true);
  });

  it("knows which addresses only the streamer has", () => {
    const from = (source: string) =>
      ids.filter((id) => addressSource(PLATFORMS[id]) === source);
    expect(from("streamer")).toEqual(["tiktok", "x", "instagram", "custom"]);
    expect(from("suggested")).toEqual(["kick"]);
    expect(from("fixed")).toEqual(["twitch", "youtube", "facebook"]);
  });

  it("a new configuration starts with Twitch and YouTube", () => {
    expect(STARTER_PLATFORMS).toEqual(["twitch", "youtube"]);
  });
});
