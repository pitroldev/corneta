import { effectiveAction, type Source } from "./estimates";
import type { MessageKey } from "./i18n";
import type { AppConfig, AppSettings } from "./types";

export type ProtectionId =
  "brb" | "bitrate" | "loudness" | "blackScreen" | "frozen" | "silent";

export interface Protection {
  id: ProtectionId;
  setting: keyof Pick<
    AppSettings,
    | "brbEnabled"
    | "autoBitrate"
    | "loudnessNormalize"
    | "blackScreenAlert"
    | "frozenFrameAlert"
    | "silentAudioAlert"
  >;
  name: MessageKey;
  desc: MessageKey;
  /** When it can get in the way. */
  caveat?: MessageKey;
  /** What sets it off and what happens then. */
  about: MessageKey;
  /** Other words the search knows it by. */
  terms: MessageKey;
}

/** The one list of protections, in the order every screen shows them. */
export const PROTECTION_GROUPS: readonly {
  title: MessageKey;
  items: readonly Protection[];
}[] = [
  {
    title: "protections.acts",
    items: [
      {
        id: "brb",
        setting: "brbEnabled",
        name: "protections.brb.name",
        desc: "protections.brb.desc",
        about: "protections.brb.about",
        terms: "protections.brb.terms",
      },
      {
        id: "bitrate",
        setting: "autoBitrate",
        name: "protections.bitrate.name",
        desc: "protections.bitrate.desc",
        about: "protections.bitrate.about",
        terms: "protections.bitrate.terms",
      },
      {
        id: "loudness",
        setting: "loudnessNormalize",
        name: "protections.loudness.name",
        desc: "protections.loudness.desc",
        caveat: "protections.loudness.caveat",
        about: "protections.loudness.about",
        terms: "protections.loudness.terms",
      },
    ],
  },
  {
    title: "protections.warns",
    items: [
      {
        id: "blackScreen",
        setting: "blackScreenAlert",
        name: "protections.blackScreen.name",
        desc: "protections.blackScreen.desc",
        caveat: "protections.blackScreen.caveat",
        about: "protections.blackScreen.about",
        terms: "protections.blackScreen.terms",
      },
      {
        id: "frozen",
        setting: "frozenFrameAlert",
        name: "protections.frozen.name",
        desc: "protections.frozen.desc",
        caveat: "protections.frozen.caveat",
        about: "protections.frozen.about",
        terms: "protections.frozen.terms",
      },
      {
        id: "silent",
        setting: "silentAudioAlert",
        name: "protections.silent.name",
        desc: "protections.silent.desc",
        caveat: "protections.silent.caveat",
        about: "protections.silent.about",
        terms: "protections.silent.terms",
      },
    ],
  },
];

export const PROTECTIONS: readonly Protection[] = PROTECTION_GROUPS.flatMap(
  (group) => group.items,
);

export const protectionsOn = (settings: AppSettings): number =>
  PROTECTIONS.filter((item) => settings[item.setting]).length;

/** Corneta can only lower the bitrate of a video it makes itself, never of one it copies from OBS. */
export const canLowerBitrate = (
  config: AppConfig,
  { sourceCodec, smartTranscodes }: Source = {},
): boolean =>
  config.targets.some(
    (target) =>
      target.enabled &&
      effectiveAction(config.mode, target, sourceCodec, smartTranscodes) ===
        "transcode",
  );
