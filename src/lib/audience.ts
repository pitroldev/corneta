import { CHAT_PROVIDERS, chatProvider } from "../platforms";
import { srcLabel } from "./chatSend";
import type { I18n } from "./i18n";
import type { LiveTarget } from "./liveTargets";
import { PLATFORMS } from "./platforms";
import type { ChatSource, ViewerItem, Viewers } from "./types";

type AudienceMetadata = Pick<ViewerItem, "audienceStatus" | "audienceOrigin">;
type AudienceI18n = Pick<I18n, "t" | "fmt">;

const originName = (origin: string) => chatProvider(origin)?.name ?? origin;

/** Only sources that report an audience status can leave the total partial. */
const hasUnknownCount = (items: readonly ViewerItem[]) =>
  items.some(
    (item) =>
      !item.audienceOrigin &&
      (item.audienceStatus === "unavailable" ||
        (item.audienceStatus === "live" && item.viewers === null)),
  );

export function audienceStatusText(
  item: AudienceMetadata,
  t: I18n["t"],
): string {
  if (item.audienceStatus === "embedded") {
    const origin = item.audienceOrigin;
    return origin && origin !== "external"
      ? t("audience.embedded", { platform: originName(origin) })
      : t("audience.embedded.unknown");
  }
  if (item.audienceStatus === "offline") return t("audience.offline");
  if (item.audienceStatus === "live") return t("audience.live");
  return t("audience.unavailable");
}

export function embeddedAudienceText(
  item: AudienceMetadata & { embeddedViewers?: number },
  { t, fmt }: AudienceI18n,
): string | null {
  if (
    item.audienceStatus !== "embedded" ||
    item.embeddedViewers === undefined ||
    !Number.isSafeInteger(item.embeddedViewers) ||
    item.embeddedViewers < 0
  )
    return null;
  const origin = item.audienceOrigin;
  return t("audience.embeddedCount", {
    platform:
      origin && origin !== "external"
        ? originName(origin)
        : t("audience.external"),
    n: fmt.num(item.embeddedViewers),
  });
}

export function showAudience(viewers: Viewers): boolean {
  return (
    viewers.total > 0 ||
    viewers.anyLive ||
    viewers.items.some((item) => item.audienceStatus !== undefined)
  );
}

export function audienceTotal(viewers: Viewers, fmt: I18n["fmt"]): string {
  const known = viewers.items.some(
    (item) =>
      item.audienceStatus !== "embedded" &&
      item.audienceStatus !== "unavailable" &&
      item.viewers !== null &&
      Number.isSafeInteger(item.viewers) &&
      item.viewers >= 0,
  );
  if (!known && viewers.total <= 0) return "—";
  const total = fmt.num(viewers.total);
  return hasUnknownCount(viewers.items) ? `≥ ${total}` : total;
}

export function audienceTooltip(
  items: readonly ViewerItem[],
  { t, fmt }: AudienceI18n,
): string {
  const rows = items
    .filter((item) => item.live || item.audienceStatus)
    .map((item) => {
      if (
        item.audienceStatus === "embedded" ||
        item.audienceStatus === "unavailable"
      ) {
        return `${item.source}: ${embeddedAudienceText(item, { t, fmt }) ?? audienceStatusText(item, t)}`;
      }
      if (item.viewers === null)
        return `${item.source}: ${t("audience.unavailable")}`;
      return t("chat.viewers.tooltip.row", {
        source: item.source,
        n: fmt.num(item.viewers),
      });
    })
    .join("\n");
  return hasUnknownCount(items) ? `${t("audience.partial")}\n${rows}` : rows;
}

export function audienceStartedAt(
  value: string | undefined,
  { t, fmt }: AudienceI18n,
): string | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;
  return t("audience.startedAt", {
    date: fmt.date(timestamp),
    time: fmt.time(timestamp),
  });
}

/** Who watches on one destination: a count, a platform nobody can ask, or a count nobody told yet. */
export type DestinationAudience = number | "none" | "unknown";

/**
 * The count comes from the chats, and one may belong to a friend's channel. With more than one chat
 * or destination from the platform, only the account's own channel is known: it takes the first
 * destination, and any other is a channel Corneta only has the key of.
 */
export function destinationAudience(
  target: Pick<LiveTarget, "id" | "platformId">,
  /** The destinations of this live, the channel of an account before others of its platform. */
  live: readonly Pick<LiveTarget, "id" | "platformId">[],
  items: readonly ViewerItem[],
  sources: readonly ChatSource[],
  login: string | undefined,
): DestinationAudience {
  const account = PLATFORMS[target.platformId]?.account;
  const provider =
    account && CHAT_PROVIDERS.find((one) => one.account === account);
  if (!provider) return "none";
  const twins = live.filter(
    ({ platformId }) => PLATFORMS[platformId]?.account === account,
  );
  if (twins.length > 1 && twins[0].id !== target.id) return "unknown";
  const found = items.filter(
    (item) =>
      item.platform === provider.id && item.audienceStatus !== "embedded",
  );
  const own = sources.filter(
    (source) =>
      source.platform === provider.id &&
      !!login &&
      source.value.trim().toLowerCase() === login.toLowerCase(),
  );
  const mine =
    found.length > 1 || twins.length > 1
      ? found.find((item) =>
          own.some((source) => srcLabel(source) === item.source),
        )
      : found[0];
  return mine?.live && mine.viewers !== null ? mine.viewers : "unknown";
}
