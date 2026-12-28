import { describe, expect, it } from "vitest";
import { makeTarget } from "./factory";
import {
  addBitrates,
  leftOutTargets,
  liveTargetRows,
  liveTargetsSignature,
  markDrops,
  signInHelpsNow,
  streamedTargets,
  TRAIL_LENGTH,
  type BitrateTrails,
} from "./liveTargets";
import type { ReadinessContext } from "./readiness";
import type { Target, TargetStatus } from "./types";

const status = (
  targetId: string,
  name: string,
  platformId: string,
  state: TargetStatus["state"] = "live",
  ownChannel = true,
): TargetStatus => ({
  targetId,
  name,
  platformId,
  action: "copy",
  ownChannel,
  state,
  bitrateKbps: 6000,
  fps: 60,
  droppedFrames: 0,
  uptimeSec: 10,
});

describe("live destination rows", () => {
  it("lists what the engine streams, even after the config drops a destination", () => {
    const twitch = { ...makeTarget("twitch"), id: "a" };
    const kick = { ...makeTarget("kick"), id: "b", enabled: false };
    const youtube = { ...makeTarget("youtube"), id: "c" };
    const signature = liveTargetsSignature({
      c: status("c", "YouTube", "youtube"),
      b: status("b", "Kick", "kick"),
      a: status("a", "Twitch", "twitch"),
    });
    const rows = [
      { id: "a", name: "Twitch", platformId: "twitch", ownChannel: true },
      { id: "b", name: "Kick", platformId: "kick", ownChannel: true },
      { id: "c", name: "YouTube", platformId: "youtube", ownChannel: true },
    ];
    expect(liveTargetRows(signature, [twitch, kick, youtube])).toEqual(rows);
    expect(liveTargetRows(signature, [youtube])).toEqual([
      rows[2],
      rows[0],
      rows[1],
    ]);
  });

  it("counts what the live streams, not what was switched since it started", () => {
    const off = { ...makeTarget("twitch"), id: "a", enabled: false };
    const added = { ...makeTarget("kick"), id: "b", enabled: true };
    const signature = liveTargetsSignature({
      a: status("a", "Twitch", "twitch"),
      c: status("c", "YouTube", "youtube"),
    });
    // The YouTube one was removed from the list, and the live still sends to it.
    expect(
      streamedTargets(signature, [added, off]).map(({ id, enabled }) => [
        id,
        enabled,
      ]),
    ).toEqual([
      ["a", true],
      ["c", true],
    ]);
  });

  it("keeps an account with the destination it came with, however the list changes", () => {
    const mine = { ...makeTarget("youtube"), id: "a", name: "Mine" };
    const guest = { ...makeTarget("youtube"), id: "b", name: "A friend's" };
    const signature = liveTargetsSignature({
      a: status("a", "Mine", "youtube"),
      b: status("b", "A friend's", "youtube", "live", false),
    });
    const order = (list: Target[]) =>
      streamedTargets(signature, list).map(({ id }) => id);
    expect(order([mine, guest])).toEqual(["a", "b"]);
    expect(order([guest, mine])).toEqual(["a", "b"]);
    expect(order([guest])).toEqual(["a", "b"]);
  });

  it("keeps the same signature while only metrics change", () => {
    const before = liveTargetsSignature({
      a: status("a", "Twitch", "twitch", "connecting"),
    });
    const after = liveTargetsSignature({
      a: { ...status("a", "Twitch", "twitch"), bitrateKbps: 5800 },
    });
    expect(after).toBe(before);
  });
});

describe("destinations left out of the live", () => {
  const target = (id: string, platform: "twitch" | "kick" | "youtube") => ({
    ...makeTarget(platform),
    id,
    enabled: false,
    hasKey: true,
    ingestUrl: "rtmps://ingest.example/app",
  });
  const signature = liveTargetsSignature({
    a: status("a", "Twitch", "twitch"),
  });

  it("offers the ones that can join and names what stops the others", () => {
    const config = [
      target("a", "twitch"),
      target("b", "kick"),
      { ...target("c", "youtube"), hasKey: false },
      // Added while the live runs, so it is on but not in it.
      { ...target("d", "kick"), enabled: true, ingestUrl: "" },
    ];
    expect(
      leftOutTargets(signature, config, { opensLive: [] }).map(
        ({ target: { id }, issues }) => [id, issues],
      ),
    ).toEqual([
      ["b", []],
      ["c", ["noKey"]],
      ["d", ["noUrl"]],
    ]);
  });

  it("needs no key when the account opens the broadcast, but only for the first one", () => {
    const first = { ...target("y", "youtube"), hasKey: false };
    const second = { ...target("z", "youtube"), hasKey: false };
    const auto: ReadinessContext = { opensLive: ["youtube"] };
    expect(leftOutTargets(signature, [first], auto)[0].issues).toEqual([]);
    const withYoutube = liveTargetsSignature({
      z: status("z", "YouTube", "youtube"),
    });
    // Turned off or taken out of the list, the live still sends to it.
    for (const list of [[first, second], [first]]) {
      expect(leftOutTargets(withYoutube, list, auto)[0].issues).toEqual([
        "noKey",
      ]);
      expect(signInHelpsNow(first, withYoutube, list)).toBe(false);
    }
    const after = liveTargetsSignature({});
    expect(signInHelpsNow(first, after, [first, second])).toBe(true);
  });
});

describe("bitrate trails", () => {
  const at = (bitrateKbps: number) => ({
    a: { ...status("a", "Twitch", "twitch"), bitrateKbps },
  });

  it("keeps the last measures of each destination, newest at the end", () => {
    let trails: BitrateTrails = {};
    for (let kbps = 1; kbps <= TRAIL_LENGTH + 3; kbps++)
      trails = addBitrates(trails, at(kbps - 1), at(kbps));
    expect(trails.a).toHaveLength(TRAIL_LENGTH);
    expect(trails.a[0]).toBe(4);
    expect(trails.a[TRAIL_LENGTH - 1]).toBe(TRAIL_LENGTH + 3);
  });

  it("adds nothing for a snapshot that measured nothing new", () => {
    const trails = addBitrates({}, {}, at(6000));
    expect(trails).toEqual({ a: [6000] });
    expect(addBitrates(trails, at(6000), at(6000))).toBe(trails);
    // A destination that is still connecting has no bitrate yet.
    expect(addBitrates(trails, at(6000), at(0))).toBe(trails);
  });
});

describe("frame losses", () => {
  const at = (droppedFrames: number) => ({
    a: { ...status("a", "Twitch", "twitch"), droppedFrames },
  });

  it("notes a loss only when the total of a destination grows", () => {
    const first = markDrops({}, at(0), at(3), 1_000);
    expect(first).toEqual({ a: [{ at: 1_000, frames: 3 }] });
    expect(markDrops(first, at(3), at(3), 2_000)).toBe(first);
    expect(markDrops(first, at(3), at(5), 3_000)).toEqual({
      a: [
        { at: 1_000, frames: 3 },
        { at: 3_000, frames: 2 },
      ],
    });
  });

  it("ignores the total of a new connection and of a window opened mid-live", () => {
    expect(markDrops({}, at(8), at(0), 1_000)).toEqual({});
    expect(markDrops({}, {}, at(8), 1_000)).toEqual({});
  });
});
