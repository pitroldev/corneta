/** What the editor of code does before any of it reaches the settings. */
import type { AlertKind } from "../../lib/types";
import { KINDS } from "../alerts";
import type { Surface } from "../look";
import type {
  CodeKey,
  CodePage,
  CodeUse,
  OverlayCode,
  OwnCode,
} from "../saved";
import { codeDraws, codeFor, fits, MAX_CODES, pageOf } from "./options";

export const surfaceOf = (key: CodeKey): Surface =>
  key.split(".")[0] as Surface;
export const kindOf = (key: CodeKey): AlertKind | null =>
  (key.split(".")[1] as AlertKind | undefined) ?? null;

export const TABS = ["html", "css", "js", "fields"] as const;
export type Tab = (typeof TABS)[number];

/** The texts each way of using code has. */
export const TABS_OF: Record<CodeUse, readonly Tab[]> = {
  css: ["css"],
  html: ["html", "css", "js"],
  streamlabs: TABS,
};

export const textOf = (code: OwnCode, tab: Tab): string => {
  switch (code.use) {
    case "css":
      return code.css ?? "";
    case "html":
    case "streamlabs":
      return code[code.use]?.[tab] ?? "";
    default:
      return "";
  }
};

export function withText(code: OwnCode, tab: Tab, text: string): OwnCode {
  switch (code.use) {
    case "css":
      return { ...code, css: text };
    case "html":
    case "streamlabs":
      return { ...code, [code.use]: { ...code[code.use], [tab]: text } };
    default:
      return code;
  }
}

const filled = <T extends object>(page: T): T | undefined => {
  const kept = Object.entries(page).filter(
    ([, value]) => value !== undefined && value !== "",
  );
  return kept.length ? (Object.fromEntries(kept) as T) : undefined;
};

/** Without anything that says nothing, which is how the settings keep it. */
export const tidy = ({ html, streamlabs, ...code }: OwnCode): OwnCode =>
  filled<OwnCode>({
    ...code,
    html: html && filled<CodePage>(html),
    streamlabs: streamlabs && filled<CodePage>(streamlabs),
  }) ?? {};

const inOrder = (value: unknown): unknown =>
  value && typeof value === "object"
    ? Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, inner]) => [key, inOrder(inner)])
    : value;
export const sameCode = (a: OwnCode = {}, b: OwnCode = {}): boolean =>
  JSON.stringify(inOrder(tidy(a))) === JSON.stringify(inOrder(tidy(b)));

/** The codes with one of them changed; one that says nothing leaves. */
export function withCode(
  codes: OverlayCode,
  key: CodeKey,
  code: OwnCode,
): OverlayCode {
  const { [key]: _, ...rest } = codes;
  const kept = tidy(code);
  return Object.keys(kept).length ? { ...rest, [key]: kept } : rest;
}

/** The same codes with Corneta drawing an overlay again; what was written stays for another day. */
export const turnedOff = (codes: OverlayCode, surface: Surface): OverlayCode =>
  (Object.keys(codes) as CodeKey[])
    .filter((key) => surfaceOf(key) === surface)
    .reduce(
      (rest, key) => withCode(rest, key, { ...codes[key], use: undefined }),
      codes,
    );

const textsOf = ({ css = "", ...code }: OwnCode): string[] => [
  css,
  ...[code.html, code.streamlabs].flatMap((page) =>
    TABS.map((tab) => page?.[tab] ?? ""),
  ),
];
/** Whether everything can be saved: each text, and all of them together. */
export function allFit(codes: OverlayCode): boolean {
  const texts = Object.values(codes).flatMap(textsOf);
  return texts.every((text) => fits(text)) && fits(texts.join(""), MAX_CODES);
}

/** Whether nothing of an overlay is left for Corneta to draw. */
export const codedWhole = (
  codes: OverlayCode | undefined,
  surface: Surface,
): boolean =>
  surface === "alerts"
    ? KINDS.every((kind) => pageOf(codeFor(codes, surface, kind)))
    : codeDraws(codes, surface);
