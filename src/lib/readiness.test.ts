import { describe, expect, it } from "vitest";
import { defaultConfig, makeTarget } from "./factory";
import {
  accountsReached,
  comesWithAccount,
  joinNames,
  obsConfigured,
  readiness,
  readinessContext,
  signInHelps,
  targetBlockers,
  counted,
  withoutPending,
  type ReadinessContext,
} from "./readiness";
import { es } from "./i18n/es";
import { interpolate, type Vars } from "./i18n/locale";
import { pt } from "./i18n/pt";
import type { LoginState } from "./store/types";
import type { PlatformId, Target } from "./types";

function target(platformId: PlatformId, patch: Partial<Target> = {}): Target {
  return { ...makeTarget(platformId), ...patch };
}

const MANUAL: ReadinessContext = { opensLive: [] };
const AUTO: ReadinessContext = { opensLive: ["youtube", "instagram"] };

describe("readiness", () => {
  it("splits enabled targets into ready and pending, ignoring disabled ones", () => {
    const twitch = target("twitch", { hasKey: true });
    const youtube = target("youtube");
    const kick = target("kick", { enabled: false });
    const r = readiness([twitch, youtube, kick], MANUAL);
    expect(r.enabled.map((t) => t.id)).toEqual([twitch.id, youtube.id]);
    expect(r.ready.map((t) => t.id)).toEqual([twitch.id]);
    expect(r.pending).toEqual([{ target: youtube, issues: ["noKey"] }]);
  });

  it("takes out what would stay off the live, and keeps the rest as it is", () => {
    const twitch = target("twitch", { hasKey: true });
    const off = target("kick", { enabled: false });
    const targets = [target("youtube"), twitch, off];
    const { pending } = readiness(targets, MANUAL);
    const config = withoutPending({ ...defaultConfig(), targets }, pending);
    expect(config.targets).toHaveLength(2);
    expect(config.targets[0]).toBe(twitch);
    expect(config.targets[1]).toBe(off);
  });

  it("counts who is ready, or says that nobody is and counts what was chosen", () => {
    const twitch = target("twitch", { hasKey: true });
    const youtube = target("youtube");
    const count = (targets: Target[]) => {
      const now = counted(
        { ...defaultConfig(), targets },
        readiness(targets, MANUAL),
      );
      return [
        now.config!.targets.map(({ id }) => id),
        now.left.map(({ id }) => id),
        now.planned,
      ];
    };
    expect(count([twitch, youtube])).toEqual([
      [twitch.id],
      [youtube.id],
      false,
    ]);
    expect(count([youtube])).toEqual([[youtube.id], [], true]);
    expect(count([{ ...youtube, enabled: false }])[2]).toBe(false);
  });

  it("lets automatic YouTube start without a pasted key", () => {
    const youtube = target("youtube");
    expect(targetBlockers(youtube, [youtube], AUTO)).toEqual([]);
    expect(targetBlockers(youtube, [youtube], MANUAL)).toEqual(["noKey"]);
  });

  it("exempts only the first enabled YouTube target, the one start provisions", () => {
    const off = target("youtube", { enabled: false });
    const first = target("youtube");
    const second = target("youtube");
    const all = [off, first, second];
    expect(all.map((t) => comesWithAccount(t, all, AUTO))).toEqual([
      false,
      true,
      false,
    ]);
    expect(targetBlockers(first, all, AUTO)).toEqual([]);
    expect(targetBlockers(second, all, AUTO)).toEqual(["noKey"]);
  });

  it("reaches the live an account opens only through a destination that is on", () => {
    const youtube = target("youtube");
    const twitch = target("twitch", { hasKey: true });
    expect(accountsReached([twitch, youtube], AUTO)).toEqual(["youtube"]);
    expect(accountsReached([twitch, youtube], MANUAL)).toEqual([]);
    const off = { ...youtube, enabled: false };
    expect(accountsReached([twitch, off], AUTO)).toEqual([]);
  });

  it("offers the sign-in only to the destination it would connect", () => {
    const off = target("youtube", { enabled: false });
    const first = target("youtube", { hasKey: true });
    const second = target("youtube");
    const all = [off, first, second];
    expect(all.map((t) => signInHelps(t, all))).toEqual([false, true, false]);
    expect(signInHelps(off, [off])).toBe(true);
    // Reading a key changes nothing but the destination that asked for it.
    const channels = [target("twitch"), target("twitch")];
    expect(channels.every((t) => signInHelps(t, channels))).toBe(true);
    expect(signInHelps(target("custom"), [])).toBe(false);
  });

  it("needs neither address nor key where the account brings both", () => {
    const youtube = target("youtube");
    const instagram = target("instagram");
    const all = [youtube, instagram];
    expect(targetBlockers(instagram, all, AUTO)).toEqual([]);
    expect(targetBlockers(instagram, all, MANUAL)).toEqual(["noUrl", "noKey"]);
    expect(targetBlockers(youtube, all, AUTO)).toEqual([]);
  });

  it("keeps URL problems blocking for automatic YouTube", () => {
    const youtube = target("youtube", { ingestUrl: "not a url" });
    expect(targetBlockers(youtube, [youtube], AUTO)).toEqual(["badUrl"]);
  });

  it("never exempts other platforms", () => {
    const kick = target("kick", { ingestUrl: "rtmps://example.test/app" });
    expect(targetBlockers(kick, [kick], AUTO)).toEqual(["noKey"]);
    expect(comesWithAccount(kick, [kick], AUTO)).toBe(false);
  });
});

describe("accounts that open the live", () => {
  const out: LoginState = { state: "out" };
  const on: LoginState = { state: "connected" };
  const opensLive = (
    youtubeAutoLive: boolean,
    patch: Partial<Parameters<typeof readinessContext>[1]>,
  ) =>
    readinessContext(
      { ...defaultConfig().settings, youtubeAutoLive },
      { twitch: out, youtube: out, kick: out, instagram: out, ...patch },
    ).opensLive;

  it("follow the login, and the setting where there is one", () => {
    expect(opensLive(true, {})).toEqual([]);
    expect(opensLive(true, { twitch: on, kick: on })).toEqual([]);
    expect(opensLive(true, { youtube: on, instagram: on })).toEqual([
      "youtube",
      "instagram",
    ]);
    expect(opensLive(false, { youtube: on, instagram: on })).toEqual([
      "instagram",
    ]);
  });
});

describe("obsConfigured", () => {
  const check = {
    reachable: true,
    pointingAtCorneta: true,
  } as Parameters<typeof obsConfigured>[0];
  it("needs a finished check that reaches OBS and points it here", () => {
    expect(obsConfigured(check)).toBe(true);
    expect(obsConfigured(null)).toBe(false);
    expect(obsConfigured("loading")).toBe(false);
    expect(
      obsConfigured({
        ...(check as object),
        pointingAtCorneta: false,
      } as Parameters<typeof obsConfigured>[0]),
    ).toBe(false);
  });

  it("counts only the user's word for a program other than OBS", () => {
    const unreachable = {
      ...(check as object),
      reachable: false,
    } as Parameters<typeof obsConfigured>[0];
    expect(obsConfigured(unreachable, false, "streamlabs")).toBe(false);
    expect(obsConfigured(unreachable, true, "streamlabs")).toBe(true);
    // An OBS that happens to be open and pointed says nothing about the other program.
    expect(obsConfigured(check, false, "other")).toBe(false);
    expect(obsConfigured("loading", true, "other")).toBe(true);
  });

  it("trusts a hand-pasted setup only while OBS cannot answer", () => {
    const unreachable = {
      ...(check as object),
      reachable: false,
      pointingAtCorneta: false,
    } as Parameters<typeof obsConfigured>[0];
    expect(obsConfigured(unreachable)).toBe(false);
    expect(obsConfigured(unreachable, true)).toBe(true);
    expect(obsConfigured("loading", true)).toBe(false);
    expect(
      obsConfigured(
        {
          ...(check as object),
          pointingAtCorneta: false,
        } as Parameters<typeof obsConfigured>[0],
        true,
      ),
    ).toBe(false);
  });
});

describe("joinNames", () => {
  const from = (dict: typeof pt | typeof es) =>
    ((key: keyof typeof pt, vars?: Vars) =>
      interpolate(dict[key], vars)) as Parameters<typeof joinNames>[1];
  const t = from(pt);
  it("reads like a sentence", () => {
    expect(joinNames([], t)).toBe("");
    expect(joinNames(["Twitch"], t)).toBe("Twitch");
    expect(joinNames(["Twitch", "YouTube"], t)).toBe("Twitch e YouTube");
    expect(joinNames(["Twitch", "YouTube", "Kick"], t)).toBe(
      "Twitch, YouTube e Kick",
    );
  });
  it("follows the Spanish rule before a name that starts with the same sound", () => {
    const names = (...list: string[]) => joinNames(list, from(es));
    expect(names("Twitch", "Kick")).toBe("Twitch y Kick");
    expect(names("Kick", "Instagram")).toBe("Kick e Instagram");
    expect(names("Instagram", "Kick")).toBe("Instagram y Kick");
    expect(names("Twitch", "Kick", "Instagram")).toBe(
      "Twitch, Kick e Instagram",
    );
  });
});
