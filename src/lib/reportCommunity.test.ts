import { describe, expect, it } from "vitest";
import { audienceShares, communityAlerts, raidToName } from "./reportCommunity";

describe("communityAlerts", () => {
  it("splits the subs only when there is more than one kind of them", () => {
    expect(communityAlerts({ byKind: { sub: 6, raid: 1 } }, true)).toEqual({
      raid: 1,
    });
    expect(
      communityAlerts({ byKind: { sub: 4, resub: 2, raid: 1 } }, true),
    ).toEqual({ sub: 4, resub: 2, raid: 1 });
  });

  it("tells the follows apart only when the followers on top are a net count", () => {
    const byKind = { follow: 12, superchat: 2 };
    expect(communityAlerts({ byKind }, true)).toEqual(byKind);
    expect(communityAlerts({ byKind }, false)).toEqual({ superchat: 2 });
  });

  it("leaves the bits to their total", () => {
    expect(communityAlerts({ byKind: { bits: 9 } }, true)).toEqual({});
  });
});

describe("raidToName", () => {
  const topRaid = { user: "tai_games", amount: 66 };

  it("names the biggest of several raids", () => {
    const alerts = { raids: 3, topRaid };
    expect(raidToName({ alerts, highlights: [{ kind: "raid" }] })).toBe(
      topRaid,
    );
  });

  it("names a single raid only when it is not among the moments", () => {
    const alerts = { raids: 1, topRaid };
    expect(raidToName({ alerts, highlights: [{ kind: "chat" }] })).toBe(
      topRaid,
    );
    expect(
      raidToName({ alerts, highlights: [{ kind: "raid" }] }),
    ).toBeUndefined();
  });

  it("says nothing of a raid that came without its size", () => {
    expect(
      raidToName({
        alerts: { raids: 2, topRaid: { user: "tai_games", amount: 0 } },
        highlights: [],
      }),
    ).toBeUndefined();
  });
});

describe("audienceShares", () => {
  const shares = (...parts: (number | null)[]) => [
    ...audienceShares(
      parts.map((sharePct, i) => ({ key: `c${i}`, sharePct })),
    ).values(),
  ];

  it("adds up to 100 whatever the decimals are", () => {
    expect(shares(71.5, 28.5)).toEqual([71, 29]);
    expect(shares(71.6, 28.4)).toEqual([72, 28]);
    expect(shares(33.3, 33.3, 33.3)).toEqual([34, 33, 33]);
    expect(shares(66.7, 16.7, 16.7)).toEqual([66, 17, 17]);
    expect(shares(75, 25)).toEqual([75, 25]);
  });

  it("leaves out the channels nobody measured", () => {
    expect(shares(100, null)).toEqual([100]);
    expect(shares(null)).toEqual([]);
  });
});
