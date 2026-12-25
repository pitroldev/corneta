import type { I18n } from "./i18n";
import { PLATFORMS } from "./platforms";
import { ACCOUNT_PROVIDERS, type AccountPlatform } from "../platforms";
import type { LoginState } from "./store/types";
import type { AppSettings, EncoderApp, ObsCheck, Target } from "./types";
import { blockingIssueCodes, type TargetIssue } from "./validation";

export interface ReadinessContext {
  /** Signed-in accounts that open a live of their own at the start. */
  opensLive: readonly AccountPlatform[];
}

export function readinessContext(
  settings: AppSettings | undefined,
  logins: Record<AccountPlatform, LoginState>,
): ReadinessContext {
  return {
    opensLive: ACCOUNT_PROVIDERS.filter(
      ({ id, connect, autoBroadcastSetting: setting }) =>
        connect === "auto-broadcast" &&
        logins[id].state === "connected" &&
        (!setting || settings?.[setting]),
    ).map(({ id }) => id),
  };
}

export interface PendingTarget {
  target: Target;
  issues: TargetIssue[];
}

export interface Readiness {
  enabled: Target[];
  ready: Target[];
  pending: PendingTarget[];
}

/**
 * Whether the account opens the live this destination joins, address and key included. An account
 * feeds only the first enabled destination of its platform (`comes_with_account` in the backend).
 */
export function comesWithAccount(
  target: Target,
  targets: Target[],
  ctx: ReadinessContext,
): boolean {
  const account = PLATFORMS[target.platformId]?.account;
  return (
    !!account &&
    ctx.opensLive.includes(account) &&
    targets.find(
      (t) => t.enabled && PLATFORMS[t.platformId]?.account === account,
    )?.id === target.id
  );
}

export function targetBlockers(
  target: Target,
  targets: Target[],
  ctx: ReadinessContext,
): TargetIssue[] {
  const issues = blockingIssueCodes(target);
  if (!comesWithAccount(target, targets, ctx)) return issues;
  return issues.filter((issue) => issue === "badUrl");
}

export function readiness(targets: Target[], ctx: ReadinessContext): Readiness {
  const enabled = targets.filter((t) => t.enabled);
  const ready: Target[] = [];
  const pending: PendingTarget[] = [];
  for (const target of enabled) {
    const issues = targetBlockers(target, targets, ctx);
    if (issues.length === 0) ready.push(target);
    else pending.push({ target, issues });
  }
  return { enabled, ready, pending };
}

/**
 * OBS answers and points at Corneta, or cannot answer and the user confirmed pasting the server
 * and key by hand. A reachable OBS that points elsewhere is never ready, whatever was confirmed.
 * Another program cannot be checked at all, so only the user's confirmation counts for it.
 */
export function obsConfigured(
  obs: ObsCheck | "loading" | null,
  manual = false,
  app: EncoderApp = "obs",
): boolean {
  if (app !== "obs") return manual;
  if (obs === null || obs === "loading") return false;
  return obs.reachable ? obs.pointingAtCorneta : manual;
}

/** Spanish "y" turns into "e" before an /i/ sound: "Kick e Instagram". */
const STARTS_WITH_I = /^h?i(?![aeou])/i;

/** Names joined as a sentence: "Twitch, YouTube e Kick". */
export function joinNames(names: string[], t: I18n["t"]): string {
  if (names.length <= 1) return names.join("");
  const last = names[names.length - 1];
  return t(
    STARTS_WITH_I.test(last) ? "golive.list.joinBeforeI" : "golive.list.join",
    { head: names.slice(0, -1).join(", "), last },
  );
}
