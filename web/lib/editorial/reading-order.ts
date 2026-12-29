import { EDITORIAL_COLLECTIONS } from "./constants";
import type { EditorialCategory, EditorialCollection } from "./types";

type Address = `${EditorialCategory}/${string}`;

/** Each topic goes from what a newcomer needs first to the rarest case. The first address of a list opens its page. */
export const READING_ORDER: Record<EditorialCollection, readonly Address[]> = {
  help: [
    "getting-started/first-stream",
    "getting-started/install-and-update",
    "getting-started/rehearsal",
    "streaming-software/automatic-obs-setup",
    "streaming-software/streamlabs-and-other-software",
    "streaming-software/brb-screen",
    "platforms/sign-in-accounts",
    "platforms/streaming-keys-and-urls",
    "platforms/title-tags-category",
    "platforms/youtube-automatic",
    "platforms/manage-platform",
    "quality/test-upload",
    "quality/quality-modes",
    "quality/auto-bitrate",
    "quality/audio-level",
    "quality/stream-metrics",
    "during-the-stream/live-screen",
    "during-the-stream/phone-deck",
    "during-the-stream/shortcuts",
    "chat-and-alerts/unified-chat-setup",
    "chat-and-alerts/obs-browser-source-overlay",
    "chat-and-alerts/overlay-styles",
    "chat-and-alerts/chat-over-game",
    "chat-and-alerts/counters",
    "chat-and-alerts/chat-questions",
    "reports-and-data/post-live-report",
    "reports-and-data/recording-and-clips",
    "reports-and-data/year-in-review",
    "reports-and-data/what-leaves-your-pc",
    "reports-and-data/move-to-another-pc",
    "reports-and-data/export-safe-diagnostic",
    "troubleshooting/obs-not-found",
    "troubleshooting/platform-reconnecting",
    "troubleshooting/stream-statuses",
  ],
  guides: [
    "multistream/what-is-multistream",
    "multistream/obs-multistream",
    "multistream/twitch-youtube-simultaneously",
    "multistream/twitch-youtube-kick",
    "multistream/kick-live-with-obs",
    "multistream/tiktok-live-from-pc",
    "multistream/instagram-live-from-pc",
    "multistream/horizontal-and-vertical-live",
    "multistream/simulcasting-rules",
    "multistream/local-vs-cloud",
    "multistream/one-platform-disconnected",
    "quality/streaming-glossary",
    "quality/best-obs-settings",
    "quality/multistream-upload-speed",
    "quality/twitch-youtube-kick-bitrate",
    "quality/resolution-and-fps",
    "quality/why-stream-lags",
    "quality/blurry-stream",
    "quality/dropped-frames",
    "quality/multistream-low-end-pc",
    "quality/live-stream-encoders",
    "quality/copy-vs-transcode",
    "quality/bitrate-quality-test",
    "operations/black-screen-no-sound",
    "operations/obs-closed-during-stream",
    "operations/chat-on-one-monitor",
    "operations/chat-alerts-obs",
    "operations/unified-chat-rules",
    "operations/vertical-clips-from-stream",
    "operations/analyze-stream-drop",
    "security/protect-stream-key",
    "comparisons/multistream-tools",
    "comparisons/restream-alternative",
  ],
};

interface Placed {
  frontmatter: {
    collection: EditorialCollection;
    category: EditorialCategory;
    slug: string;
  };
}

/** An article missing from the list goes after the others, so a new one still shows up. */
export function inReadingOrder<T extends Placed>(documents: readonly T[]): T[] {
  const place = ({ frontmatter: { collection, category, slug } }: T) => {
    const order = READING_ORDER[collection];
    const at = order.indexOf(`${category}/${slug}`);
    return at < 0 ? order.length : at;
  };
  const shelf = ({ frontmatter }: T) =>
    EDITORIAL_COLLECTIONS.indexOf(frontmatter.collection);
  return [...documents].sort(
    (left, right) => shelf(left) - shelf(right) || place(left) - place(right),
  );
}
