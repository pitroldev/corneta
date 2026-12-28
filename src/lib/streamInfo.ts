import type {
  AccountPlatform,
  AccountProviderSpec,
  StreamInfoFields,
} from "../platforms/types";
import type { AppSettings, PlatformStreamInfo, StreamOverrides } from "./types";

type TagLimits = NonNullable<StreamInfoFields["tags"]>;

/** Platforms refuse spaces and symbols in a tag, so words join: "sem spoiler" becomes "SemSpoiler". */
export function normalizeTag(raw: string, maxLength: number): string {
  const words = raw
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)
    .map((word) => [...word]);
  const letters =
    words.length > 1
      ? words.flatMap(([first, ...rest]) => [
          first!.toLocaleUpperCase(),
          ...rest,
        ])
      : (words[0] ?? []);
  return letters.slice(0, maxLength).join("");
}

const sameTag = (a: string, b: string) =>
  a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** The same list when the tag is empty, already there or one too many. */
export function addTag(
  tags: string[],
  raw: string,
  { max, maxLength }: TagLimits,
): string[] {
  const tag = normalizeTag(raw, maxLength);
  if (!tag || tags.length >= max || tags.some((old) => sameTag(old, tag)))
    return tags;
  return [...tags, tag];
}

/** Suggestions the platform does not have yet, without repeating one spelled differently. */
export function suggestTags(tags: string[], suggestions: string[]): string[] {
  return suggestions.filter(
    (tag, i) =>
      !tags.some((old) => sameTag(old, tag)) &&
      suggestions.findIndex((other) => sameTag(other, tag)) === i,
  );
}

/** Merges a change into what one platform has of its own; nothing left drops the platform. */
export function changeOwn(
  overrides: StreamOverrides,
  platform: AccountPlatform,
  change: PlatformStreamInfo,
): StreamOverrides {
  const { title, tags, cover } = { ...overrides[platform], ...change };
  const own: PlatformStreamInfo = {
    ...(title?.trim() && { title: title.trim() }),
    ...(tags && { tags }),
    ...(cover && { cover }),
  };
  const next = { ...overrides };
  delete next[platform];
  return Object.keys(own).length > 0 ? { ...next, [platform]: own } : next;
}

/** Only what the signed-in platforms would receive. */
export function ownFor(
  overrides: StreamOverrides,
  platforms: readonly AccountPlatform[],
): StreamOverrides {
  return Object.fromEntries(
    platforms.flatMap((id) => (overrides[id] ? [[id, overrides[id]]] : [])),
  );
}

/** An empty list cleared the platform's tags; keeping it would clear them again on every update. */
export function afterSending(
  overrides: StreamOverrides,
  sent: readonly AccountPlatform[],
): StreamOverrides {
  return sent.reduce(
    (next, id) =>
      next[id]?.tags?.length === 0
        ? changeOwn(next, id, { tags: undefined })
        : next,
    overrides,
  );
}

export type InfoSettings = Pick<
  AppSettings,
  "streamTitle" | "streamCategory" | "streamOverrides"
>;

/** What a platform would receive now, to compare with what it last got; "" when it is nothing. */
export function infoSignature(
  settings: InfoSettings,
  { id, streamInfo }: Pick<AccountProviderSpec, "id" | "streamInfo">,
): string {
  const { title: own, tags, cover } = settings.streamOverrides[id] ?? {};
  const title = own || settings.streamTitle.trim();
  const category =
    streamInfo.games || streamInfo.broadCategories
      ? settings.streamCategory.trim()
      : "";
  return title || category || tags || cover
    ? JSON.stringify([title, category, tags, cover])
    : "";
}

/** By platform, the signature of what it last received. */
export type SentInfo = Partial<Record<AccountPlatform, string>>;

/** The platforms whose title, category, tags or cover changed here since they last got one. */
export function pendingInfo(
  settings: InfoSettings,
  providers: readonly Pick<AccountProviderSpec, "id" | "streamInfo">[],
  sent: SentInfo,
): AccountPlatform[] {
  return providers
    .filter((provider) => {
      const now = infoSignature(settings, provider);
      return now !== "" && now !== sent[provider.id];
    })
    .map(({ id }) => id);
}
