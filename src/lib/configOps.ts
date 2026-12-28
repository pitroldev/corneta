import { makeTarget } from "./factory";
import type { AppConfig, PlatformId, Profile, Target } from "./types";

export function suffixName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

const names = (config: AppConfig): Set<string> =>
  new Set(config.targets.map((t) => t.name));

export function addTarget(
  config: AppConfig,
  platformId: PlatformId,
): { config: AppConfig; id: string } {
  const t = makeTarget(platformId);
  t.name = suffixName(t.name, names(config));
  return { config: { ...config, targets: [...config.targets, t] }, id: t.id };
}

export function updateTarget(
  config: AppConfig,
  id: string,
  patch: Partial<Target>,
): AppConfig {
  return {
    ...config,
    targets: config.targets.map((target) => {
      if (target.id !== id) return target;
      const next = { ...target, ...patch };
      // Derive protocol from the URL to keep frontend validation and vault persistence consistent.
      if (patch.ingestUrl !== undefined && patch.protocol === undefined) {
        const scheme = /^rtmps?:\/\//i.exec(patch.ingestUrl.trim())?.[0];
        if (scheme)
          next.protocol = scheme.toLowerCase().startsWith("rtmps")
            ? "rtmps"
            : "rtmp";
      }
      return next;
    }),
  };
}

export const removeTarget = (config: AppConfig, id: string): AppConfig => ({
  ...config,
  targets: config.targets.filter((t) => t.id !== id),
});

export function insertAt<Item>(
  list: readonly Item[],
  item: Item,
  index: number,
): Item[] {
  return [...list.slice(0, index), item, ...list.slice(index)];
}

/** Where one that left a list goes back to: after the nearest of those that came before it. */
export function placeOf(
  id: string,
  order: readonly string[],
  now: readonly string[],
): number {
  const before = order.slice(0, order.indexOf(id));
  const nearest = before.filter((one) => now.includes(one)).pop();
  return nearest === undefined ? 0 : now.indexOf(nearest) + 1;
}

/** A list with the ones that left it, each in the place it had in `order`. */
export function withMissing(
  order: readonly string[],
  now: readonly string[],
): string[] {
  const all = [...now];
  for (const id of order)
    if (!all.includes(id)) all.splice(placeOf(id, order, all), 0, id);
  return all;
}

export const idsOf = (list: readonly { id: string }[]): string[] =>
  list.map(({ id }) => id);

/** Puts a removed target back in its own profile, which may not be the one in use anymore. */
export function insertTarget(
  config: AppConfig,
  target: Target,
  order: readonly string[],
  profileId = config.activeProfileId,
): AppConfig {
  const inUse = profileId === config.activeProfileId;
  const home = inUse
    ? config
    : config.profiles.find(({ id }) => id === profileId);
  if (!home || home.targets.some(({ id }) => id === target.id)) return config;
  const place = placeOf(target.id, order, idsOf(home.targets));
  const targets = insertAt(home.targets, target, place);
  if (inUse) return { ...config, targets };
  return {
    ...config,
    profiles: config.profiles.map((profile) =>
      profile.id === profileId ? { ...profile, targets } : profile,
    ),
  };
}

export function toggleTarget(config: AppConfig, id: string): AppConfig {
  return {
    ...config,
    targets: config.targets.map((t) =>
      t.id === id ? { ...t, enabled: !t.enabled } : t,
    ),
  };
}

export function reorderTargets(
  config: AppConfig,
  ordered: Target[],
): AppConfig {
  return { ...config, targets: ordered };
}

/** Duplicate without a stream key; the caller supplies the new ID. */
export function duplicateTarget(
  config: AppConfig,
  id: string,
  newId: string,
): AppConfig {
  const index = config.targets.findIndex((t) => t.id === id);
  const t = config.targets[index];
  if (!t) return config;
  const copy: Target = {
    ...t,
    id: newId,
    name: suffixName(t.name, names(config)),
    hasKey: false,
    encoding: {
      ...t.encoding,
      preset: t.encoding.preset ? { ...t.encoding.preset } : undefined,
    },
  };
  const targets = [...config.targets];
  targets.splice(index + 1, 0, copy);
  return { ...config, targets };
}

export function moveTarget(
  config: AppConfig,
  id: string,
  dir: -1 | 1,
): AppConfig {
  const i = config.targets.findIndex((t) => t.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= config.targets.length) return config;
  const targets = [...config.targets];
  [targets[i], targets[j]] = [targets[j], targets[i]];
  return { ...config, targets };
}

/** The live context a profile carries next to its destinations. */
function liveContext(settings: AppConfig["settings"]) {
  return {
    streamTitle: settings.streamTitle,
    streamCategory: settings.streamCategory,
    streamOverrides: settings.streamOverrides,
    youtubePrivacy: settings.youtubePrivacy,
  };
}

/** The active profile mirrors what is on screen: destinations, mode and live context. */
export function withActiveProfile(config: AppConfig): AppConfig {
  return {
    ...config,
    profiles: config.profiles.map((p) =>
      p.id === config.activeProfileId
        ? {
            ...p,
            mode: config.mode,
            targets: config.targets,
            ...liveContext(config.settings),
          }
        : p,
    ),
  };
}

/** Switch to a profile; one saved before it kept a live context leaves the current one in place. */
function applyProfile(config: AppConfig, prof: Profile): AppConfig {
  const settings = { ...config.settings };
  if (prof.streamTitle !== undefined) settings.streamTitle = prof.streamTitle;
  if (prof.streamCategory !== undefined)
    settings.streamCategory = prof.streamCategory;
  if (prof.streamOverrides !== undefined)
    settings.streamOverrides = prof.streamOverrides;
  if (prof.youtubePrivacy !== undefined)
    settings.youtubePrivacy = prof.youtubePrivacy;
  return {
    ...config,
    activeProfileId: prof.id,
    mode: prof.mode,
    targets: prof.targets.map((t) => ({ ...t })),
    settings,
  };
}

export function loadProfile(config: AppConfig, id: string): AppConfig {
  const prof = config.profiles.find((p) => p.id === id);
  if (!prof) return config;
  // Keep edits made elsewhere, like a title set from the deck, in the profile being left.
  return applyProfile(withActiveProfile(config), prof);
}

export function addProfile(
  config: AppConfig,
  id: string,
  label: (n: number) => string,
): AppConfig {
  const taken = new Set(config.profiles.map((p) => p.name));
  let n = config.profiles.length + 1;
  while (taken.has(label(n))) n++;
  const prof: Profile = {
    id,
    name: label(n),
    mode: config.mode,
    targets: config.targets.map((t) => ({ ...t })),
    ...liveContext(config.settings),
  };
  return {
    ...config,
    profiles: [...config.profiles, prof],
    activeProfileId: id,
  };
}

/** Puts a removed profile back in its place; `active` goes back to it too. */
export function insertProfile(
  config: AppConfig,
  profile: Profile,
  index: number,
  active: boolean,
): AppConfig {
  if (config.profiles.some(({ id }) => id === profile.id)) return config;
  const profiles = insertAt(config.profiles, profile, index);
  const next = { ...config, profiles };
  return active ? loadProfile(next, profile.id) : next;
}

/** Never remove the last profile; removing the active one selects the first remaining profile. */
export function removeProfile(config: AppConfig, id: string): AppConfig {
  if (config.profiles.length <= 1) return config;
  const profiles = config.profiles.filter((p) => p.id !== id);
  if (config.activeProfileId === id) {
    return applyProfile({ ...config, profiles }, profiles[0]);
  }
  return { ...config, profiles };
}

export function renameProfile(
  config: AppConfig,
  id: string,
  name: string,
): AppConfig {
  return {
    ...config,
    profiles: config.profiles.map((p) => (p.id === id ? { ...p, name } : p)),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Key order and null versus an absent field are not edits; configs arrive from both Rust and spreads. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b || (a == null && b == null)) return true;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameJson(item, b[index]))
    );
  if (!isRecord(a) || !isRecord(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
    sameJson(a[key], b[key]),
  );
}

function mergeEdits(base: unknown, local: unknown, remote: unknown): unknown {
  if (sameJson(local, base)) return remote;
  if (sameJson(remote, base) || sameJson(remote, local)) return local;
  if (!isRecord(base) || !isRecord(local) || !isRecord(remote)) return local;
  const merged: Record<string, unknown> = {};
  for (const key of new Set([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(remote),
  ])) {
    const value = mergeEdits(base[key], local[key], remote[key]);
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

/**
 * Rebase this window's unsaved edits (`base` to `local`) onto `remote`, saved later by another window.
 * Fields left untouched locally take the remote value; a field changed on both sides keeps the local
 * edit. Arrays such as targets and profiles are replaced whole.
 */
export function rebaseConfig(
  base: AppConfig,
  local: AppConfig,
  remote: AppConfig,
): AppConfig {
  return {
    ...(mergeEdits(base, local, remote) as AppConfig),
    revision: remote.revision,
  };
}
