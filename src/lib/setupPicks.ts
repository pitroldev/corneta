import { addTarget } from "./configOps";
import { PLATFORMS, SETUP_PLATFORMS, STARTER_PLATFORMS } from "./platforms";
import type { AppConfig, PlatformId, Target } from "./types";

/** The destinations setup may turn off but never delete, and whether each one was on. */
export type OwnTargets = ReadonlyMap<string, boolean>;

/** Still the list every installation starts with. */
const untouched = (targets: readonly Target[]) =>
  targets.length === STARTER_PLATFORMS.length &&
  targets.every(
    (target) =>
      STARTER_PLATFORMS.includes(target.platformId) &&
      !target.hasKey &&
      target.ingestUrl === PLATFORMS[target.platformId].ingestUrl,
  );

/** What was the streamer's when setup opened. `fresh` means nothing was set up before it. */
export const ownTargets = (
  targets: readonly Target[],
  fresh: boolean,
): OwnTargets =>
  new Map(
    fresh && untouched(targets)
      ? []
      : targets.map(({ id, enabled }) => [id, enabled]),
  );

/** The platforms setup opens with marked. */
export const markedAtFirst = (
  targets: readonly Target[],
  own: OwnTargets,
): PlatformId[] =>
  SETUP_PLATFORMS.filter((id) =>
    targets.some((target) => target.platformId === id && own.get(target.id)),
  );

/** The streamer gave it a key or typed an address. */
const filledIn = ({ platformId, hasKey, ingestUrl }: Target) =>
  hasKey || (!!ingestUrl && ingestUrl !== PLATFORMS[platformId]?.ingestUrl);

/**
 * The configuration with the marked platforms on. One that is not marked turns off, and leaves the
 * list only when setup itself had put it there and nothing was filled in.
 */
export function withMarked(
  config: AppConfig,
  marked: readonly PlatformId[],
  own: OwnTargets,
): AppConfig {
  const wanted = new Set(marked);
  let next: AppConfig = {
    ...config,
    targets: config.targets
      .filter(
        (target) =>
          wanted.has(target.platformId) ||
          own.has(target.id) ||
          filledIn(target),
      )
      .map((target) =>
        wanted.has(target.platformId) ? target : { ...target, enabled: false },
      ),
  };
  for (const platformId of marked) {
    const mine = next.targets.filter(
      (target) => target.platformId === platformId,
    );
    if (mine.length === 0) next = addTarget(next, platformId).config;
    else if (!mine.some(({ enabled }) => enabled)) {
      const before = mine.filter(({ id }) => own.get(id));
      const back = new Set(before.length > 0 ? before : mine.slice(0, 1));
      next = {
        ...next,
        targets: next.targets.map((target) =>
          back.has(target) ? { ...target, enabled: true } : target,
        ),
      };
    }
  }
  return next;
}
