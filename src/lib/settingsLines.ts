import { IS_WINDOWS } from "./api/runtime";
import type { I18n, MessageKey } from "./i18n";
import { PROTECTIONS, type ProtectionId } from "./protections";
import { matchesSetting } from "./settingsSearch";
import type { SettingsTopic } from "./settingsTopics";
import { shortcuts } from "./shortcuts";

export const TOPIC_NAMES: Record<SettingsTopic, MessageKey> = {
  recording: "settings.topic.recording",
  protections: "protections.title",
  obs: "settings.topic.obs",
  shortcuts: "settings.topic.shortcuts",
  phone: "settings.topic.phone",
  desktop: "settings.topic.desktop",
  language: "settings.topic.language",
  data: "settings.topic.data",
};

export const AUTOSTART_NAME: MessageKey = IS_WINDOWS
  ? "settings.system.autostart.windows"
  : "settings.system.autostart.title";

/** A line of Settings that the search finds. */
export interface SettingLine {
  /** Id of its element on the screen. */
  id: string;
  topic: SettingsTopic;
  name: MessageKey;
  /** Other words people look for it with. */
  terms: MessageKey;
  /** It sits in the folded part of its topic. */
  folded?: boolean;
  /** The line to go to while this one is not on the screen, such as the switch that shows it. */
  behind?: string;
}

const RECORDING: readonly SettingLine[] = [
  {
    id: "record",
    topic: "recording",
    name: "settings.record.video.label",
    terms: "settings.record.terms",
  },
  {
    id: "record.chat",
    topic: "recording",
    name: "settings.record.chat.label",
    terms: "settings.record.chat.terms",
  },
  {
    id: "record.keep",
    topic: "recording",
    name: "settings.record.keep.label",
    terms: "settings.record.keep.terms",
    behind: "record",
  },
  {
    id: "record.dir",
    topic: "recording",
    name: "settings.record.dir.label",
    terms: "settings.record.dir.terms",
    behind: "record",
  },
  {
    id: "record.test",
    topic: "recording",
    name: "settings.record.test.label",
    terms: "settings.record.terms",
    behind: "record",
  },
];

export const protectionLine = (id: ProtectionId) => `protection-${id}`;

/** The settings a protection has of its own, in its row. */
const OF_A_PROTECTION: Partial<Record<ProtectionId, SettingLine>> = {
  brb: {
    id: "protection-brb-screen",
    topic: "protections",
    name: "settings.brb.slate.label",
    terms: "settings.brb.slate.terms",
  },
  loudness: {
    id: "protection-loudness-target",
    topic: "protections",
    name: "settings.loudness.target.label",
    terms: "settings.loudness.target.terms",
    behind: protectionLine("loudness"),
  },
};

const PROTECTION_LINES: readonly SettingLine[] = PROTECTIONS.flatMap(
  ({ id, name, terms }) => {
    const own = OF_A_PROTECTION[id];
    return [
      { id: protectionLine(id), topic: "protections", name, terms },
      ...(own ? [own] : []),
    ];
  },
);

const OBS: readonly SettingLine[] = [
  {
    id: "obs.connection",
    topic: "obs",
    name: "settings.obs.connection.title",
    terms: "settings.obs.connection.terms",
  },
  {
    id: "obs.autostart",
    topic: "obs",
    name: "settings.obs.autostart.title",
    terms: "settings.obs.autostart.terms",
  },
  {
    id: "obs.password",
    topic: "obs",
    name: "settings.obs.password.title",
    terms: "settings.obs.password.terms",
  },
  {
    id: "obs.address",
    topic: "obs",
    name: "settings.obs.address.title",
    terms: "settings.obs.address.terms",
    folded: true,
  },
  {
    id: "obs.local",
    topic: "obs",
    name: "settings.obs.local.title",
    terms: "settings.obs.local.terms",
    folded: true,
  },
];

const PHONE: readonly SettingLine[] = [
  {
    id: "deck",
    topic: "phone",
    name: "settings.deck.toggle",
    terms: "settings.deck.terms",
  },
  {
    id: "deck.pair",
    topic: "phone",
    name: "settings.deck.pair.title",
    terms: "settings.deck.pair.terms",
    behind: "deck",
  },
  {
    id: "deck.devices",
    topic: "phone",
    name: "settings.deck.devices",
    terms: "settings.deck.devices.terms",
    behind: "deck",
  },
  {
    id: "camera",
    topic: "phone",
    name: "settings.camera.toggle",
    terms: "settings.camera.terms",
  },
  {
    id: "camera.phone",
    topic: "phone",
    name: "settings.camera.phone",
    terms: "settings.camera.phone.terms",
    behind: "camera",
  },
  {
    id: "camera.obs",
    topic: "phone",
    name: "settings.camera.obs",
    terms: "settings.camera.obs.terms",
    behind: "camera",
  },
];

const DESKTOP: readonly SettingLine[] = [
  {
    id: "system.tray",
    topic: "desktop",
    name: "settings.system.tray.title",
    terms: "settings.system.tray.terms",
  },
  {
    id: "system.autostart",
    topic: "desktop",
    name: AUTOSTART_NAME,
    terms: "settings.system.autostart.terms",
  },
];

const X11: SettingLine = {
  id: "system.x11",
  topic: "desktop",
  name: "settings.system.x11.title",
  terms: "settings.system.x11.terms",
};

const LANGUAGE: readonly SettingLine[] = [
  {
    id: "textSize",
    topic: "language",
    name: "settings.textSize.title",
    terms: "settings.textSize.terms",
  },
  {
    id: "language",
    topic: "language",
    name: "settings.language.title",
    terms: "settings.language.terms",
  },
  {
    id: "theme",
    topic: "language",
    name: "settings.theme.title",
    terms: "settings.theme.terms",
  },
];

const DATA: readonly SettingLine[] = [
  {
    id: "data.backup",
    topic: "data",
    name: "settings.data.backup.title",
    terms: "settings.data.backup.terms",
  },
  {
    id: "data.crashes",
    topic: "data",
    name: "settings.data.crashes.title",
    terms: "settings.data.crashes.terms",
  },
  {
    id: "data.usage",
    topic: "data",
    name: "settings.data.usage.title",
    terms: "settings.data.usage.terms",
  },
  {
    id: "logs",
    topic: "data",
    name: "settings.data.logs.title",
    terms: "settings.log.terms",
  },
  {
    id: "data.sent",
    topic: "data",
    name: "settings.data.sent.title",
    terms: "settings.data.sent.terms",
    folded: true,
  },
];

/** Every line this system has, in the order of the screen. */
export function settingLines({
  gameChat,
  x11,
}: {
  /** The chat can sit over a game here, so it has shortcuts. */
  gameChat: boolean;
  /** Opening through X11 is a choice here. */
  x11: boolean;
}): SettingLine[] {
  return [
    ...RECORDING,
    ...PROTECTION_LINES,
    ...OBS,
    ...shortcuts(gameChat).map(({ action, label }): SettingLine => ({
      id: `shortcut-${action}`,
      topic: "shortcuts",
      name: label,
      terms:
        action === "markMoment"
          ? "settings.hotkey.markMoment.terms"
          : "settings.hotkey.terms",
      // Where the desktop itself keeps the keys, they have no lines of their own.
      behind: "shortcuts.desktop",
    })),
    ...PHONE,
    ...DESKTOP,
    ...(x11 ? [X11] : []),
    ...LANGUAGE,
    ...DATA,
  ];
}

/** The lines a query finds by name, by a similar word or by the name of their topic. */
export function findSettings(
  query: string,
  lines: readonly SettingLine[],
  t: I18n["t"],
): SettingLine[] {
  return lines.filter(({ name, topic, terms }) =>
    matchesSetting(query, t(name), `${t(TOPIC_NAMES[topic])} ${t(terms)}`),
  );
}
