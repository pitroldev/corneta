/** One subject at a time in Settings, in the order of its index. */
export const SETTINGS_TOPICS = [
  "recording",
  "protections",
  "obs",
  "shortcuts",
  "phone",
  "desktop",
  "language",
  "data",
] as const;
export type SettingsTopic = (typeof SETTINGS_TOPICS)[number];
