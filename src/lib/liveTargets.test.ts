import { describe, expect, it } from "vitest";
import { makeTarget } from "./factory";
import {
  leftOutTargets,
  liveTargetRows,
  liveTargetsSignature,
} from "./liveTargets";
import type { ReadinessContext } from "./readiness";
import type { TargetStatus } from "./types";

const status = (
  targetId: string,
  name: string,
  platformId: string,
  state: TargetStatus["state"] = "live",
): TargetStatus => ({
  targetId,
  name,
  platformId,
  action: "copy",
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
    expect(liveTargetRows(signature, [twitch, kick, youtube])).toEqual([
      { id: "a", name: "Twitch", platformId: "twitch" },
      { id: "b", name: "Kick", platformId: "kick" },
      { id: "c", name: "YouTube", platformId: "youtube" },
    ]);
    expect(liveTargetRows(signature, [youtube])).toEqual([
      { id: "c", name: "YouTube", platformId: "youtube" },
      { id: "a", name: "Twitch", platformId: "twitch" },
      { id: "b", name: "Kick", platformId: "kick" },
    ]);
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
    expect(
      leftOutTargets(withYoutube, [first, second], auto)[0].issues,
    ).toEqual(["noKey"]);
  });
});
