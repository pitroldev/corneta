/** Pictures for places that only take an address. */
import type { ChatBadge } from "../../lib/types";
import { CHAT_BADGES, PLAIN_BADGE } from "../badges";
import type { ShownAlert } from "../code/protocol";
import { httpsUrl, picture, type PlatformMark } from "../dom";
import { letters } from "../letters";

/** With a size of its own, for code that sets none. */
const drawn = (size: number, viewBox: string, inner: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${inner}</svg>`,
  )}`;

const written = (text: string, at: string, more = "") =>
  `<text ${at} text-anchor="middle" dominant-baseline="middle"${more}>${text.replace(/[&<>]/g, "")}</text>`;

export const emojiPicture = (emoji: string): string =>
  drawn(160, "0 0 100 100", written(emoji, 'x="50" y="56" font-size="80"'));

export const logoPicture = ({ icon, color }: PlatformMark): string =>
  drawn(48, "0 0 24 24", `<path fill="${color}" d="${icon}"/>`);

const STAR =
  "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z";
const TICK = "M9.5 18.5 3.5 12.5l2.3-2.3 3.7 3.7 8.7-8.7 2.3 2.3z";
const SIGNS: Record<string, string> = {
  broadcaster:
    "M4 7h9a2 2 0 0 1 2 2v1.5l5-3v9l-5-3V15a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z",
  moderator: "M12 2.5 19.5 5v6c0 5-3.2 8.7-7.5 10.5C7.7 19.7 4.5 16 4.5 11V5z",
  vip: "M7 4h10l4.5 5.5L12 20.5 2.5 9.5z",
  subscriber: STAR,
  founder: STAR,
  partner: TICK,
  verified: TICK,
};

/** Themes only know badges as square pictures, and some platforms send nothing but their name. */
function badgePicture({ kind, label }: ChatBadge): string {
  const [background, ink] = CHAT_BADGES[kind] ?? PLAIN_BADGE;
  const sign = SIGNS[kind];
  const inner = sign
    ? `<path fill="${ink}" transform="translate(4.5 4.5) scale(.625)" d="${sign}"/>`
    : written(
        (letters(label || kind)[0] ?? "").toUpperCase(),
        'x="12" y="13" font-size="15"',
        ` font-family="Segoe UI, sans-serif" font-weight="800" fill="${ink}"`,
      );
  return drawn(
    36,
    "0 0 24 24",
    `<rect width="24" height="24" rx="5" fill="${background}"/>${inner}`,
  );
}

export const badgeImage = (badge: ChatBadge): HTMLImageElement =>
  picture(
    httpsUrl(badge.url) ?? badgePicture(badge),
    badge.title || badge.label || "",
    `badge ${badge.kind}-icon`,
  );

export interface Picture {
  node: HTMLImageElement | HTMLVideoElement;
  url: string;
}

/** What the streamer chose for an alert, or its emoji. */
export function pictureOf({ picture, emoji, volume }: ShownAlert): Picture {
  const url = picture ? URL.createObjectURL(picture.data) : emojiPicture(emoji);
  if (picture?.kind !== "video") {
    const node = document.createElement("img");
    node.alt = "";
    node.src = url;
    node.className = picture ? "picture" : "picture emoji";
    return { node, url };
  }
  const node = document.createElement("video");
  node.className = "picture";
  node.playsInline = true;
  node.autoplay = true;
  node.muted = volume === undefined;
  node.loop = volume === undefined;
  if (volume !== undefined) node.volume = volume;
  node.src = url;
  return { node, url };
}
