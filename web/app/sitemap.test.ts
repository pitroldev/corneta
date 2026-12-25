import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import sitemap from "./sitemap";

describe("editorial sitemap", () => {
  // Reads and validates the whole catalog, which takes longer under a full parallel run.
  it("publishes the complete editorial catalog in every language", async () => {
    const entries = await sitemap();
    const paths = entries.map((entry) => new URL(entry.url).pathname);

    const phaseOnePaths = [
      "/guides/multistream/obs-multistream",
      "/help/getting-started/first-stream",
      "/help/streaming-software/automatic-obs-setup",
      "/help/platforms/manage-platform",
      "/help/platforms/streaming-keys-and-urls",
      "/help/quality/quality-modes",
      "/guides/multistream/twitch-youtube-simultaneously",
      "/guides/quality/multistream-upload-speed",
      "/guides/quality/why-stream-lags",
      "/help/reports-and-data/export-safe-diagnostic",
      "/guides/multistream/local-vs-cloud",
      "/guides/multistream/twitch-youtube-kick",
    ];

    const phaseTwoPaths = [
      "/guides/quality/twitch-youtube-kick-bitrate",
      "/guides/quality/dropped-frames",
      "/guides/multistream/one-platform-disconnected",
      "/guides/multistream/simulcasting-rules",
      "/guides/operations/unified-chat-rules",
      "/guides/security/protect-stream-key",
      "/guides/quality/live-stream-encoders",
      "/guides/quality/copy-vs-transcode",
      "/guides/operations/obs-closed-during-stream",
      "/guides/operations/analyze-stream-drop",
      "/help/quality/test-upload",
      "/help/troubleshooting/stream-statuses",
      "/help/quality/stream-metrics",
      "/help/streaming-software/brb-screen",
      "/help/quality/auto-bitrate",
      "/help/chat-and-alerts/unified-chat-setup",
      "/help/chat-and-alerts/obs-browser-source-overlay",
      "/help/reports-and-data/post-live-report",
      "/help/troubleshooting/obs-not-found",
      "/help/troubleshooting/platform-reconnecting",
    ];

    const phaseThreePaths = [
      "/guides/comparisons/restream-alternative",
      "/guides/multistream/horizontal-and-vertical-live",
      "/guides/operations/chat-alerts-obs",
      "/guides/quality/multistream-low-end-pc",
      "/guides/quality/resolution-and-fps",
      "/guides/quality/streaming-glossary",
      "/guides/comparisons/multistream-tools",
    ];

    const publishedPhasePaths = [
      ...phaseOnePaths,
      ...phaseTwoPaths,
      ...phaseThreePaths,
    ];
    expect(paths).toEqual(expect.arrayContaining(publishedPhasePaths));
    expect(
      paths.filter((path) => publishedPhasePaths.includes(path)),
    ).toHaveLength(publishedPhasePaths.length);
    for (const prefix of ["", "/en", "/es"]) {
      expect(paths).toEqual(
        expect.arrayContaining(
          publishedPhasePaths.map((path) => prefix + path),
        ),
      );
      expect(paths).toContain(`${prefix}/guides`);
      expect(paths).toContain(`${prefix}/help`);
      expect(paths).toContain(`${prefix}/legal/privacy`);
      expect(paths).not.toContain(`${prefix}/help/obs/automatic-obs-setup`);
    }
    expect(paths).not.toContain("/guides/obs/why-stream-lags");
    // The root only negotiates the language; each home has its own address.
    expect(paths).not.toContain("/");
    expect(paths).toContain("/pt-BR");
    expect(paths).toContain("/en");
    expect(paths).toContain("/es");
    const homes = entries.filter((entry) =>
      /^\/(?:pt-BR|en|es)$/.test(new URL(entry.url).pathname),
    );
    expect(homes).toHaveLength(3);
    for (const { alternates } of homes) {
      expect(Object.keys(alternates?.languages ?? {}).sort()).toEqual([
        "en",
        "es",
        "pt-BR",
        "x-default",
      ]);
    }
  }, 30_000);
});
