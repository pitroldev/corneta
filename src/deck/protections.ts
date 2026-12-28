import type { MessageKey } from "../lib/i18n";
import type { DeckState } from "./model";

/** The protections of the PC, in its order and with its names. */
export const DECK_PROTECTIONS: readonly {
  id: keyof DeckState["protections"];
  name: MessageKey;
  desc: MessageKey;
}[] = [
  {
    id: "brb",
    name: "deck.health.protect.brb",
    desc: "deck.health.protect.brb.desc",
  },
  {
    id: "autoBitrate",
    name: "deck.health.protect.autoBitrate",
    desc: "deck.health.protect.autoBitrate.desc",
  },
  {
    id: "loudness",
    name: "deck.health.protect.loudness",
    desc: "deck.health.protect.loudness.desc",
  },
  {
    id: "blackScreen",
    name: "deck.health.protect.blackScreen",
    desc: "deck.health.protect.blackScreen.desc",
  },
  {
    id: "frozenScreen",
    name: "deck.health.protect.frozen",
    desc: "deck.health.protect.frozen.desc",
  },
  {
    id: "silentAudio",
    name: "deck.health.protect.silent",
    desc: "deck.health.protect.silent.desc",
  },
];
