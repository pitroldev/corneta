import type { BarId } from "@/app/_bars/bars";
import type { BarsCopy } from "@/app/_bars/bars-layer";
import type { ChatId, ChatScript } from "@/app/_bars/crowd";
import type { HowCopy } from "@/app/_bars/how-demo";
import type { LookCopy } from "@/app/_bars/look-demo";
import type { PauseWords } from "@/app/_bars/pause";
import type { ReceiptCopy } from "@/app/_bars/receipt";
import {
  PLATFORM_IDS,
  type PlatformId,
} from "../app/_components/platform-logos";
import type { Locale, MessageKey, T } from "@/lib/i18n";
import { lookName, LOOKS, lookSheet, type Look } from "./looks";

/** Dictionary lists use "|" between items. */
export const items = (text: string) => text.split("|");

export const platformNames = (t: T) =>
  Object.fromEntries(
    PLATFORM_IDS.map((id) => [
      id,
      t(`page-data.destinations.${id}.name` as MessageKey),
    ]),
  ) as Record<PlatformId, string>;

/** Names short enough for the top of a bar. */
export const barNames = (t: T): Record<BarId, string> => ({
  ...platformNames(t),
  x: "X",
});

export const barsCopy = (t: T): BarsCopy => ({
  names: barNames(t),
  pills: {
    live: t("bars.live"),
    down: t("bars.down"),
    brb: t("bars.brb"),
    muted: t("bars.muted"),
    wait: t("bars.wait"),
    replay: t("bars.replay"),
  },
});

/** The words of the app's own pause screen. */
export const pauseWords = (t: T): PauseWords => ({
  title: t("bars.brb"),
  subtitle: t("brb.subtitle"),
});

export const howCopy = (t: T): HowCopy => ({
  names: barNames(t),
  window: t("app.window"),
  off: t("app.off"),
  on: t("app.on"),
  idle: t("app.idle"),
  wait: t("app.wait"),
  paused: t("app.paused"),
  brb: t("app.brb"),
  route: t("app.copy"),
  pause: t("app.pause"),
  resume: t("app.resume"),
  ready: t("app.ready"),
  platforms: t("app.platforms"),
  count: t("app.count"),
  go: t("app.go"),
  brbNow: t("app.brb.now"),
  brbBack: t("app.brb.back"),
  cut: t("app.cut"),
  unit: t("shelf.unit"),
  screen: pauseWords(t),
});

const FEATURES = 22;
/** The ones that the version before this page does not have. */
const NEW_FEATURES = [2, 4, 8, 9, 10, 11, 20];

export const receiptCopy = (t: T, soon: boolean): ReceiptCopy => ({
  shop: t("price.shop"),
  hint: t("price.hint"),
  more: t("price.more"),
  zero: t("price.zero"),
  total: t("price.total"),
  pay: t("price.pay"),
  nothing: t("price.nothing"),
  items: Array.from({ length: FEATURES }, (_, i) => {
    const [name, text] = items(t(`price.${i + 1}` as MessageKey));
    return soon && NEW_FEATURES.includes(i + 1)
      ? [name, `${text} ${t("soon.part")}`]
      : [name, text];
  }),
});

export const chatScript = (t: T): ChatScript => ({
  people: items(t("live.chat.people")).map((person) => {
    const [platform, name, color] = person.split(":");
    return { platform: platform as ChatId, name, color };
  }),
  you: t("live.chat.you"),
  idle: items(t("live.chat.idle")),
  reply: items(t("live.chat.reply")),
});

/** The same people, talking about the game on the screen. */
export const gameScript = (t: T): ChatScript => ({
  ...chatScript(t),
  idle: items(t("over.chat")),
});

const forEachLook = (value: (look: Look) => string) =>
  Object.fromEntries(LOOKS.map((look) => [look, value(look)])) as Record<
    Look,
    string
  >;

export const lookCopy = (t: T, locale: Locale): LookCopy => ({
  names: forEachLook((look) => t(lookName(look))),
  sheets: forEachLook((look) => lookSheet(locale, look)),
  menu: t("look.pick"),
  alt: t("look.alt"),
});
