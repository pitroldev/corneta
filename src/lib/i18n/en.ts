// Desktop English dictionary. Follow docs/VOICE-AND-TONE.md; preserve placeholders, rich markup, units, and provider labels.
import type { Dict } from "./pt";

import { main } from "./main-en";
import { shared } from "./shared-en";
import { deck } from "./deck-en";
import { reports } from "./reports-en";
import { overlay } from "./overlay-en";
import { look } from "./look-en";
export const en: Dict = {
  ...main,
  ...deck,
  ...reports,
  ...overlay,
  ...look,
  ...shared,
};
