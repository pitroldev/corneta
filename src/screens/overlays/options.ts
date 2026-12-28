import type { SelectOption } from "../../components/Select";
import type { I18n, MessageKey } from "../../lib/i18n";
import type { Surface } from "../../overlay/look";

/** What a setting can be: the value the settings file keeps and what it is called. */
type Choices = readonly (readonly [value: string, label: MessageKey])[];

const SIDES: Choices = [
  ["top", "chat.overlay.pos.top"],
  ["bottom", "chat.overlay.pos.bottom"],
];
const CORNERS: Choices = [
  ["top-left", "chat.overlay.pos.topLeft"],
  ["top-right", "chat.overlay.pos.topRight"],
  ["bottom-left", "chat.overlay.pos.bottomLeft"],
  ["bottom-right", "chat.overlay.pos.bottomRight"],
];

export const POSITIONS: Record<Surface, Choices> = {
  chat: [
    ["bottom", "chat.overlay.chatPos.bottom"],
    ["top", "chat.overlay.chatPos.top"],
  ],
  alerts: [...SIDES, ["center", "chat.overlay.pos.center"], ...CORNERS],
  highlight: [...SIDES, ...CORNERS.slice(2)],
  // In the middle it would cover the game.
  counter: [...SIDES, ...CORNERS],
};
export const SIZES: Choices = [
  ["sm", "chat.overlay.scale.sm"],
  ["md", "chat.overlay.scale.md"],
  ["lg", "chat.overlay.scale.lg"],
];
export const HIGHLIGHT_TIMES: Choices = [
  ["0", "chat.overlay.highlightDur.manual"],
  ["15", "chat.overlay.highlightDur.15"],
  ["30", "chat.overlay.highlightDur.30"],
  ["60", "chat.overlay.highlightDur.60"],
];
export const HIGHLIGHT_THEMES: Choices = [
  ["dark", "chat.overlay.highlightTheme.dark"],
  ["light", "chat.overlay.highlightTheme.light"],
];

export const optionsIn = (
  choices: Choices,
  t: I18n["t"],
): SelectOption<string>[] =>
  choices.map(([value, label]) => ({ value, label: t(label) }));
