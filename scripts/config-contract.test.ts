import { readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { describe, expect, it, vi } from "vitest";
import {
  addProfile,
  addTarget,
  duplicateTarget,
  moveTarget,
  removeTarget,
  renameProfile,
  toggleTarget,
  updateTarget,
} from "../src/lib/configOps";
import { defaultConfig } from "../src/lib/factory";
import { PLATFORMS } from "../src/lib/platforms";
import { ownTargets, withMarked } from "../src/lib/setupPicks";
import type { AppConfig, PlatformId } from "../src/lib/types";
import { OPTIONS, type Look } from "../src/overlay/options";

const ids = vi.hoisted(() => ({ next: 0 }));
vi.mock("../src/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/utils")>()),
  uid: (prefix = "t") => `${prefix}_${String(++ids.next).padStart(4, "0")}`,
}));

/** src-tauri's config tests run every scenario through the native validator. */
const FIXTURE = new URL(
  "../src-tauri/tests/fixtures/config-contract.json",
  import.meta.url,
);

function scenarios(): { name: string; config: AppConfig }[] {
  ids.next = 0;
  const base = defaultConfig();
  const platforms = Object.keys(PLATFORMS) as PlatformId[];
  const everyPlatform = platforms.reduce(
    (config, platform) => addTarget(config, platform).config,
    base,
  );
  const first = everyPlatform.targets[0]!.id;
  const edited = updateTarget(
    toggleTarget(
      moveTarget(
        duplicateTarget(everyPlatform, first, "tgt_copy"),
        "tgt_copy",
        1,
      ),
      first,
    ),
    "tgt_copy",
    { name: "Cópia editada", ingestUrl: "rtmps://example.com/live" },
  );
  const withProfiles = renameProfile(
    addProfile(edited, "prof_second", (n) => `Perfil ${n}`),
    "prof_second",
    "Podcast",
  );
  const trimmed = removeTarget(withProfiles, first);
  const synced = withMarked(
    base,
    ["kick", "custom"],
    ownTargets(base.targets, true),
  );
  const settings: AppConfig = {
    ...base,
    settings: {
      ...base.settings,
      youtubePrivacy: "unlisted",
      youtubeMadeForKids: true,
      youtubeAutoLive: false,
      streamTitle: "Live de teste",
      streamOverrides: {
        twitch: { tags: ["Português", "SemSpoiler"] },
        kick: { title: "Só na Kick", tags: [] },
        youtube: { cover: "0123456789abcdef0123456789abcdef" },
      },
      blackScreenAlert: true,
    },
  };
  const reframed: AppConfig = {
    ...everyPlatform,
    targets: everyPlatform.targets.map((t) =>
      t.platformId === "tiktok"
        ? {
            ...t,
            encoding: {
              ...t.encoding,
              reframe: {
                x: 0.4,
                y: 0.5,
                zoom: 0.9,
                layout: "split",
                top: { x: 1, y: 1, zoom: 0.3 },
                splitRatio: 0.4,
              },
              sceneReframes: [
                { scene: "Só conversa", x: 0.1, y: 0.5, zoom: 0.8 },
              ],
            },
          }
        : t,
    ),
  };
  const everyOption = Object.fromEntries(
    Object.entries(OPTIONS).map(([key, { base }]) => [key, base]),
  ) as Look;
  const picture = "0123456789abcdef0123456789abcdef.webm";
  const jingle = "fedcba9876543210fedcba9876543210.mp3";
  const dressed: AppConfig = {
    ...base,
    settings: {
      ...base.settings,
      overlayLook: everyOption,
      overlaySurfaceLooks: {
        alerts: { apart: true, look: everyOption },
        highlight: { apart: false, look: { shape: "ticket", tilt: -2.5 } },
        counter: { apart: false, look: {} },
      },
      overlaySavedLooks: [
        {
          id: "look_channel",
          name: "Minha cara",
          look: { accent: "#ff4fa3", font: "local:Comic Sans MS" },
          surfaces: { alerts: { apart: false, look: { party: "confetti" } } },
        },
      ],
      overlayAlertRules: {
        raid: {
          emoji: "🏴‍☠️",
          image: picture,
          text: "{nome} trouxe {quantia} pessoas!",
          color: "#7c5cff",
          min: 5,
          secs: 12,
          sound: "video",
        },
        sub: { sound: `file:${jingle}` },
        tip: {
          look: { shape: "ticket", tilt: -2.5 },
          size: 120,
          enter: "drop",
          party: "coins",
          volume: 80,
          big: {
            from: 50,
            look: everyOption,
            emoji: "💎",
            image: picture,
            text: "{nome} doou {valor}!!!",
            color: "#ffd23f",
            size: 200,
            enter: "spin",
            party: "fireworks",
            secs: 15,
            sound: "video",
            volume: 150,
          },
        },
        follow: { off: true },
      },
      overlayAlertSound: `file:${jingle}`,
      overlayAlertVolume: 60,
      overlayMedia: [
        { file: picture, name: "invasão.webm" },
        { file: jingle, name: "corneta.mp3" },
      ],
      channelLook: {
        color: "#ff4fa3",
        letters: "pixel",
        name: "Ana ao vivo",
        apart: true,
        pause: { color: "#2fd6c3", letters: "full" },
        poster: { letters: "plain" },
      },
      lookStraightOnAir: true,
      overlayChatHideBots: true,
      overlayChatHiddenNames: ["nightbot"],
      overlayCode: {
        chat: {
          use: "streamlabs",
          css: ".msg {\n  rotate: 2deg;\n}\n",
          streamlabs: {
            html: '<div id="log">{message}</div>',
            css: "#log { color: {cor} }",
            js: "document.addEventListener('onLoad', () => {});",
            fields: '{ "cor": { "type": "colorpicker", "value": "#fff" } }',
          },
          width: 500,
          height: 700,
        },
        alerts: {
          use: "html",
          html: { html: "<h1>{frase}</h1>", css: "h1 {}", js: "// é ação" },
        },
        "alerts.raid": {
          use: "streamlabs",
          streamlabs: { css: "body {}" },
          show: "bounceInDown",
          hide: "zoomOut",
          letters: "wiggle",
        },
        "alerts.tip": { use: "none" },
        counter: { use: "css", css: ".counter {}" },
      },
    },
  };
  return [
    { name: "default", config: base },
    { name: "every platform added", config: everyPlatform },
    { name: "duplicated, moved, toggled and edited", config: edited },
    { name: "second profile renamed", config: withProfiles },
    { name: "target removed", config: trimmed },
    { name: "platforms synced from onboarding", config: synced },
    { name: "settings changed", config: settings },
    {
      name: "vertical destination split into camera and game, with a scene of its own",
      config: reframed,
    },
    { name: "overlays dressed as the channel", config: dressed },
  ];
}

describe("configuration contract with the native validator", () => {
  it("matches the fixture the Rust tests validate", async () => {
    const actual = await format(JSON.stringify(scenarios(), null, 2), {
      parser: "json",
    });
    if (process.env.UPDATE_CONFIG_CONTRACT === "1") {
      writeFileSync(FIXTURE, actual);
    }
    expect(
      actual,
      "regenerate with UPDATE_CONFIG_CONTRACT=1, then run `cargo test ts_generated_configs`",
    ).toBe(readFileSync(FIXTURE, "utf8"));
  });
});
