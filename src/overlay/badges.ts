/** The badges beside a name, as pictures or as small labels. */
import type { ChatBadge, ChatMessage } from "../lib/types";
import { el, httpsUrl, picture } from "./dom";

export type BadgeInks = Record<
  string,
  readonly [background: string, ink: string]
>;

export const badgesOf = (
  { badges = [] }: Pick<ChatMessage, "badges">,
  inks: BadgeInks,
  other: readonly [background: string, ink: string],
): HTMLElement[] =>
  badges.flatMap((badge: ChatBadge) => {
    const url = httpsUrl(badge.url);
    if (url) return picture(url, badge.title || badge.label || "", "badge");
    if (!badge.label) return [];
    const pill = el("span", "badge", badge.label);
    const [background, ink] = inks[badge.kind] ?? other;
    pill.style.background = background;
    pill.style.color = ink;
    return pill;
  });

export const CHAT_BADGES: BadgeInks = {
  broadcaster: ["#ff5a3c", "#fff"],
  moderator: ["#22c55e", "#fff"],
  vip: ["#e879f9", "#fff"],
  subscriber: ["#ffb323", "#2a1c00"],
  staff: ["#7c9cff", "#fff"],
  partner: ["#7c9cff", "#fff"],
};
export const PLAIN_BADGE = ["#4a4136", "#fff"] as const;
