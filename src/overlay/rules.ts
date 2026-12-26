/** What the style editor does to each kind of alert and to the files the streamer brought. */
import type { AlertKind, AppSettings } from "../lib/types";
import type { OwnFile } from "./media";
import type { AlertChange, AlertRule, AlertRules, BigChange } from "./saved";
import { soundFile } from "./sounds";

/** The settings that can name a file. */
const USERS = [
  "overlayLook",
  "overlaySurfaceLooks",
  "overlaySavedLooks",
  "overlayAlertRules",
  "overlayAlertSound",
] as const;
type Files = Pick<AppSettings, (typeof USERS)[number] | "overlayMedia">;
/** Code names a file by its address, anywhere in the text. */
type Coded = Pick<AppSettings, "overlayCode">;

/** Matches the native limit. */
const MAX_FILES = 60;

/** Empty values are what Corneta does without being told. */
const chosen = <T extends object>(change: T): T =>
  Object.fromEntries(Object.entries(change).filter(([, value]) => value)) as T;

/** Changes one kind of alert; empty values go back to what Corneta does. */
export function withRule(
  rules: AlertRules,
  kind: AlertKind,
  patch: AlertRule,
): AlertRules {
  const { [kind]: before, ...rest } = rules;
  const rule = chosen({ ...before, ...patch });
  return Object.keys(rule).length ? { ...rest, [kind]: rule } : rest;
}

/** Changes what is different about the large amounts of a kind; without a `from` nothing is. */
export function withBig(
  rules: AlertRules,
  kind: AlertKind,
  patch: Partial<BigChange>,
): AlertRules {
  const big = chosen({ ...rules[kind]?.big, ...patch });
  return withRule(rules, kind, {
    big: big.from ? { ...big, from: big.from } : undefined,
  });
}

type Shown = Pick<AppSettings, "overlayAlertRules" | "overlayShowFollows">;

export const isShown = (s: Shown, kind: AlertKind): boolean =>
  !s.overlayAlertRules[kind]?.off &&
  (kind !== "follow" || s.overlayShowFollows);

/** New followers had a switch of their own before the other kinds did. */
export const show = (s: Shown, kind: AlertKind, on: boolean): Shown => ({
  overlayAlertRules: withRule(s.overlayAlertRules, kind, {
    off: kind !== "follow" && !on,
  }),
  overlayShowFollows: kind === "follow" ? on : s.overlayShowFollows,
});

const names = (value: unknown, file: string): boolean =>
  typeof value === "string" && (value === file || soundFile(value) === file);

const uses = (value: unknown, file: string): boolean =>
  names(value, file) ||
  (!!value &&
    typeof value === "object" &&
    Object.values(value).some((inner) => uses(inner, file)));

/** The same settings without whatever named the file. */
function without<T>(value: T, file: string): T {
  if (Array.isArray(value))
    return value.map((inner: unknown) => without(inner, file)) as T;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, inner]) => !names(inner, file))
      .map(([key, inner]) => [key, without(inner, file)]),
  ) as T;
}

/** Puts a file at the top of the list; past the limit, the oldest one nothing uses leaves. */
export function keepFile(s: Files & Coded, own: OwnFile): OwnFile[] {
  const others = s.overlayMedia.filter(({ file }) => file !== own.file);
  if (others.length < MAX_FILES) return [own, ...others];
  const code = JSON.stringify(s.overlayCode);
  const spare =
    [...others]
      .reverse()
      .find(
        ({ file }) =>
          !code.includes(file) && !USERS.some((key) => uses(s[key], file)),
      ) ?? others[others.length - 1];
  return [own, ...others.filter((other) => other !== spare)];
}

/** Without a video there is nothing for its sound to come from. */
const heard = <T extends AlertChange>(change: T, image = change.image): T =>
  change.sound === "video" && !image ? { ...change, sound: undefined } : change;

/** Takes a file off the list and off whatever was using it. */
export function forgetFile(s: Files, file: string): Files {
  let rules: AlertRules = {};
  for (const kind of Object.keys(s.overlayAlertRules) as AlertKind[]) {
    const { big, ...rule } = without(s.overlayAlertRules[kind]!, file);
    rules = withRule(rules, kind, heard(rule));
    if (big) rules = withBig(rules, kind, heard(big, big.image ?? rule.image));
  }
  return {
    overlayMedia: s.overlayMedia.filter((own) => own.file !== file),
    overlayLook: without(s.overlayLook, file),
    overlaySurfaceLooks: without(s.overlaySurfaceLooks, file),
    overlaySavedLooks: without(s.overlaySavedLooks, file),
    overlayAlertRules: rules,
    overlayAlertSound: names(s.overlayAlertSound, file)
      ? "chime"
      : s.overlayAlertSound,
  };
}
