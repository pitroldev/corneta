import type { I18n } from "./i18n";
import { PLATFORMS } from "./platforms";
import {
  ACCOUNT_PROVIDERS,
  accountProvider,
  type AccountPlatform,
} from "../platforms";
import type { LoginState, State } from "./store/types";
import type {
  AppConfig,
  AppSettings,
  EncoderApp,
  ObsCheck,
  Target,
} from "./types";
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

export type Listed = Pick<Target, "id" | "platformId" | "enabled">;

/** The one destination that joins the live an account opens (`account_destination` in the backend). */
const fedBy = (account: AccountPlatform, targets: readonly Listed[]) =>
  targets.find(
    (t) => t.enabled && PLATFORMS[t.platformId]?.account === account,
  );

/** Whether the account opens the live this destination joins, address and key included. */
export function comesWithAccount(
  target: Omit<Listed, "enabled">,
  targets: readonly Listed[],
  ctx: ReadinessContext,
): boolean {
  const account = PLATFORMS[target.platformId]?.account;
  return (
    !!account &&
    ctx.opensLive.includes(account) &&
    fedBy(account, targets)?.id === target.id
  );
}

/** The accounts whose lives reach a destination that is on. */
export const accountsReached = (
  targets: readonly Listed[],
  { opensLive }: ReadinessContext,
): AccountPlatform[] => opensLive.filter((account) => fedBy(account, targets));

/** What decides where a live goes, to tell whether any of it changed since. */
export const whereTo = ({
  config,
  chatLogin,
  signIns,
  keyChanges,
}: Pick<State, "config" | "chatLogin" | "signIns" | "keyChanges">) =>
  config && [
    config.activeProfileId,
    config.targets
      .filter(({ enabled }) => enabled)
      .map(({ id, platformId, ingestUrl }) => [id, platformId, ingestUrl]),
    accountsReached(
      config.targets,
      readinessContext(config.settings, chatLogin),
    ).map((id) => [id, signIns[id]]),
    keyChanges,
  ];

/**
 * Whether signing in gives this destination what it lacks. The live an account opens is for one
 * destination, so signing in from another would change that one and leave this as it was.
 */
export function signInHelps(
  target: Omit<Listed, "enabled">,
  targets: readonly Listed[],
): boolean {
  const account = PLATFORMS[target.platformId]?.account;
  if (!account) return false;
  return (
    accountProvider(account)?.connect !== "auto-broadcast" ||
    (fedBy(account, targets) ?? target).id === target.id
  );
}

export function targetBlockers(
  target: Target,
  targets: readonly Listed[],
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

/** What GO LIVE puts on air: a destination that lacks something stays out. */
export function withoutPending(
  config: AppConfig,
  pending: PendingTarget[],
): AppConfig {
  const out = new Set(pending.map(({ target }) => target.id));
  return {
    ...config,
    targets: config.targets.filter(({ id }) => !out.has(id)),
  };
}

export interface Counted {
  config: AppConfig | null;
  /** Destinations that are on and do not count, because they still lack something. */
  left: Target[];
  /** Nothing is ready yet, so the count is of what was chosen and says how it will be. */
  planned: boolean;
}

/** The destinations a comparison of quality is about. */
export function counted(
  config: AppConfig | null,
  { ready, pending }: Readiness,
): Counted {
  if (!config || ready.length === 0)
    return { config, left: [], planned: pending.length > 0 };
  return {
    config: withoutPending(config, pending),
    left: pending.map(({ target }) => target),
    planned: false,
  };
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
