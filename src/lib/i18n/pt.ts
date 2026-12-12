// Desktop pt-BR dictionary and Dict type source. Follow docs/VOICE-AND-TONE.md before changing copy.

import { main } from "./main-pt";
import { shared } from "./shared-pt";
import { deck } from "./deck-pt";
import { reports } from "./reports-pt";
export const pt = { ...main, ...deck, ...reports, ...shared } as const;

export type Dict = Record<keyof typeof pt, string>;
export type MessageKey = keyof typeof pt;
