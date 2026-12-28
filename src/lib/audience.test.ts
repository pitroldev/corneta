import { describe, expect, it } from "vitest";
import {
  audienceStartedAt,
  audienceStatusText,
  audienceTooltip,
  audienceTotal,
  destinationAudience,
  embeddedAudienceText,
  showAudience,
} from "./audience";
import { buildI18n } from "./i18n/core";
import { pt } from "./i18n/pt";
import { en } from "./i18n/en";
import { makeTarget } from "./factory";
import { liveTargetsSignature, streamedTargets } from "./liveTargets";
import type { ChatSource, TargetStatus, ViewerItem, Viewers } from "./types";

const native: ViewerItem = {
  platform: "cinefy",
  source: "Cinefy channel",
  viewers: 0,
  live: true,
  audienceStatus: "live",
};
const embedded: ViewerItem = {
  ...native,
  viewers: null,
  audienceStatus: "embedded",
  audienceOrigin: "twitch",
};
const snapshot = (items: ViewerItem[]): Viewers => ({
  items,
  total: items.reduce((total, item) => total + (item.viewers ?? 0), 0),
  anyLive: items.some((item) => item.live),
});

describe.each([
  {
    locale: "pt-BR" as const,
    dictionary: pt,
    excluded: "audiência não somada",
    unavailable: "indisponível",
  },
  {
    locale: "en" as const,
    dictionary: en,
    excluded: "excluded from the total",
    unavailable: "unavailable",
  },
])(
  "audience presentation ($locale)",
  ({ locale, dictionary, excluded, unavailable }) => {
    const i18n = buildI18n(locale, dictionary);
    it("shows a measured zero and distinguishes it from an unavailable count", () => {
      expect(showAudience(snapshot([native]))).toBe(true);
      expect(audienceTotal(snapshot([native]), i18n.fmt)).toBe("0");
      const missing = {
        ...native,
        live: false,
        viewers: null,
        audienceStatus: "unavailable",
      } as const;
      expect(showAudience(snapshot([missing]))).toBe(true);
      expect(audienceTotal(snapshot([missing]), i18n.fmt)).toBe("—");
      expect(audienceTooltip([missing], i18n)).toContain(unavailable);
    });
    it("identifies an embedded platform without presenting its count as Cinefy audience", () => {
      expect(audienceTotal(snapshot([embedded]), i18n.fmt)).toBe("—");
      expect(audienceStatusText(embedded, i18n.t)).toContain("Twitch");
      expect(audienceTooltip([embedded], i18n)).toContain(excluded);
      expect(audienceTooltip([embedded], i18n)).not.toContain(": 0");
    });
    it("keeps native counts and external notices together in a mixed tooltip", () => {
      const twitch = {
        ...native,
        platform: "twitch",
        source: "Twitch channel",
        viewers: 123,
        audienceStatus: undefined,
      } as const;
      expect(audienceTotal(snapshot([twitch, embedded]), i18n.fmt)).toBe("123");
      const text = audienceTooltip([twitch, embedded], i18n);
      expect(text).toContain("Twitch channel: 123");
      expect(text).toContain(excluded);
    });
    it("keeps an unknown embedded origin explicit", () => {
      expect(
        audienceStatusText(
          { audienceStatus: "embedded", audienceOrigin: "external" },
          i18n.t,
        ),
      ).toContain(excluded);
    });
    it("shows a reported embedded count only as external audience", () => {
      const item = { ...embedded, embeddedViewers: 1115 };
      expect(audienceTotal(snapshot([item]), i18n.fmt)).toBe("—");
      const text = embeddedAudienceText(item, i18n);
      expect(text).toContain("Twitch");
      expect(text).toContain(i18n.fmt.num(1115));
      expect(text).toContain(excluded);
      expect(audienceTooltip([item], i18n)).toContain(text);
      expect(
        embeddedAudienceText({ ...native, embeddedViewers: 999 }, i18n),
      ).toBeNull();
      expect(
        embeddedAudienceText({ ...embedded, embeddedViewers: -1 }, i18n),
      ).toBeNull();
      expect(
        embeddedAudienceText(
          { ...embedded, embeddedViewers: Number.NaN },
          i18n,
        ),
      ).toBeNull();
    });
    it("labels a partial count instead of implying the unavailable channel has no viewers", () => {
      const known = { ...native, source: "Known channel", viewers: 100 };
      const unknown = {
        ...native,
        viewers: null,
        audienceStatus: "unavailable",
      } as const;
      expect(audienceTotal(snapshot([known, unknown]), i18n.fmt)).toBe("≥ 100");
      expect(audienceTooltip([known, unknown], i18n)).toContain(
        i18n.t("audience.partial"),
      );
    });
    it("does not imply a live stream for an observed offline zero", () => {
      const offline = {
        ...native,
        live: false,
        audienceStatus: "offline",
      } as const;
      expect(audienceTotal(snapshot([offline]), i18n.fmt)).toBe("0");
      expect(audienceStatusText(offline, i18n.t)).toBe(
        i18n.t("audience.offline"),
      );
    });
    it("ignores missing or invalid start times", () => {
      expect(audienceStartedAt(undefined, i18n)).toBeNull();
      expect(audienceStartedAt("invalid", i18n)).toBeNull();
      expect(audienceStartedAt("2026-09-09T19:11:46Z", i18n)).not.toBeNull();
    });
    it("preserves the empty legacy counter state", () => {
      expect(showAudience({ total: 0, anyLive: false, items: [] })).toBe(false);
    });
  },
);

describe("audience of one destination", () => {
  const twitch = (source: string, viewers: number | null): ViewerItem => ({
    platform: "twitch",
    source,
    viewers,
    live: viewers !== null,
  });
  const sources = [
    { id: "a", platform: "twitch", value: "petro", name: "", enabled: true },
    {
      id: "b",
      platform: "twitch",
      value: "amiga",
      name: "Canal da amiga",
      enabled: true,
    },
  ] satisfies ChatSource[];
  const destination = { id: "t", platformId: "twitch" };
  const alone = (
    items: ViewerItem[],
    chats: ChatSource[],
    login: string | undefined,
  ) => destinationAudience(destination, [destination], items, chats, login);

  it("reads the count of the platform the destination belongs to", () => {
    expect(alone([twitch("petro", 212)], [], undefined)).toBe(212);
    expect(alone([twitch("petro", 0)], [], "")).toBe(0);
  });

  it("picks the signed-in channel when a friend's chat is open too", () => {
    const items = [twitch("Canal da amiga", 900), twitch("petro", 212)];
    expect(alone(items, sources, "Petro")).toBe(212);
    // Without an account there is no way to tell whose channel is whose.
    expect(alone(items, sources, undefined)).toBe("unknown");
  });

  it("never repeats one channel's count on two destinations of the platform", () => {
    const second = { id: "u", platformId: "twitch" };
    const count = (login: string | undefined, items = [twitch("petro", 212)]) =>
      [destination, second].map((one) =>
        destinationAudience(one, [destination, second], items, sources, login),
      );
    expect(count("petro")).toEqual([212, "unknown"]);
    // The only chat open may be the one of the second destination.
    expect(count(undefined)).toEqual(["unknown", "unknown"]);
    expect(count("petro", [twitch("Canal da amiga", 900)])).toEqual([
      "unknown",
      "unknown",
    ]);
  });

  it("stays with the same destination when the list is reordered or loses one", () => {
    const mine = { ...makeTarget("twitch"), id: "t" };
    const guest = { ...makeTarget("twitch"), id: "u" };
    const status = (id: string, ownChannel: boolean): TargetStatus => ({
      targetId: id,
      name: id,
      platformId: "twitch",
      action: "copy",
      ownChannel,
      state: "live",
      bitrateKbps: 6000,
      fps: 60,
      droppedFrames: 0,
      uptimeSec: 10,
    });
    const signature = liveTargetsSignature({
      t: status("t", true),
      u: status("u", false),
    });
    const items = [twitch("petro", 212)];
    for (const list of [[mine, guest], [guest, mine], [guest]]) {
      const live = streamedTargets(signature, list);
      expect(
        [mine, guest].map((one) =>
          destinationAudience(one, live, items, sources, "petro"),
        ),
      ).toEqual([212, "unknown"]);
    }
  });

  it("tells a count that did not arrive from a platform nobody can ask", () => {
    expect(alone([], [], "petro")).toBe("unknown");
    expect(alone([twitch("petro", null)], [], "petro")).toBe("unknown");
    const custom = { id: "c", platformId: "custom" };
    expect(destinationAudience(custom, [custom], [], [], undefined)).toBe(
      "none",
    );
  });

  it("does not take the audience of a player embedded elsewhere", () => {
    expect(
      alone(
        [{ ...twitch("petro", 50), audienceStatus: "embedded" }],
        [],
        undefined,
      ),
    ).toBe("unknown");
  });
});
