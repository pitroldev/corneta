import { accountProvider, type AccountPlatform } from "../platforms";
import { PLATFORMS } from "./platforms";
import {
  comesWithAccount,
  type Listed,
  type ReadinessContext,
} from "./readiness";
import type { AppSettings, Target, YoutubePrivacy } from "./types";

/** One thing worth reading in the line of a destination before the live. */
export type LineFact =
  | { kind: "portrait"; split: boolean }
  | {
      kind: "title";
      /**
       * "kept": the platform keeps the title it has. "none": the broadcast opens without one.
       * "there": Corneta cannot change it, so it is up to the streamer on the platform.
       */
      from: "own" | "shared" | "kept" | "none" | "there";
    }
  | { kind: "tags"; count: number }
  | { kind: "privacy"; value: YoutubePrivacy }
  | { kind: "cover" };

/**
 * The account whose title, tags and cover reach this destination. An account feeds only the first
 * enabled destination of its platform; another one is a channel Corneta only has the key of.
 */
export function titleAccount(
  target: Omit<Listed, "enabled">,
  targets: readonly Listed[],
  signedIn: readonly AccountPlatform[],
): AccountPlatform | undefined {
  const account = PLATFORMS[target.platformId]?.account;
  if (!account || !signedIn.includes(account)) return undefined;
  const first = targets.find(
    (one) => one.enabled && PLATFORMS[one.platformId]?.account === account,
  );
  return first?.id === target.id ? account : undefined;
}

/** Accounts that this live's title goes to, in the order of the list. */
export function titleAccounts(
  targets: readonly Listed[],
  signedIn: readonly AccountPlatform[],
): AccountPlatform[] {
  return targets.flatMap(
    (target) =>
      (target.enabled && titleAccount(target, targets, signedIn)) || [],
  );
}

/** How the picture gets to a destination; "sent" leaves another OBS canvas already vertical. */
export type PictureShape = "landscape" | "portrait" | "split" | "sent";

export function pictureShape({ platformId, encoding }: Target): PictureShape {
  const preset = encoding.preset ?? PLATFORMS[platformId]?.recommended;
  if (!preset || preset.height <= preset.width) return "landscape";
  if (encoding.sourceFeed === "vertical") return "sent";
  return encoding.reframe?.layout === "split" ? "split" : "portrait";
}

/** What there is to say of a destination that lacks nothing. */
export type PlatformFact = "off" | "account" | "key" | "portrait" | "split";

export function platformFacts(
  target: Target,
  targets: Target[],
  ctx: ReadinessContext,
): PlatformFact[] {
  if (!target.enabled) return ["off"];
  const enters = comesWithAccount(target, targets, ctx) ? "account" : "key";
  const shape = pictureShape(target);
  if (shape === "landscape") return [enters];
  return [enters, shape === "split" ? "split" : "portrait"];
}

export function lineFacts(
  target: Target,
  account: AccountPlatform | undefined,
  settings: AppSettings,
  { opensLive }: ReadinessContext,
): LineFact[] {
  const facts: LineFact[] = [];
  const shape = pictureShape(target);
  if (shape !== "landscape")
    facts.push({ kind: "portrait", split: shape === "split" });
  if (!account) return [...facts, { kind: "title", from: "there" }];

  const own = settings.streamOverrides[account];
  const opens = opensLive.includes(account);
  facts.push({
    kind: "title",
    from: own?.title
      ? "own"
      : settings.streamTitle.trim()
        ? "shared"
        : opens
          ? "none"
          : "kept",
  });
  if (own?.tags?.length) facts.push({ kind: "tags", count: own.tags.length });
  if (opens && accountProvider(account)?.autoBroadcastSetting)
    facts.push({ kind: "privacy", value: settings.youtubePrivacy });
  if (own?.cover) facts.push({ kind: "cover" });
  return facts;
}
