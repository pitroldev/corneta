// Desktop Spanish dictionary. Follow docs/VOICE-AND-TONE.md; platform names take no article ("en Twitch").
import type { Dict } from "./pt";

import { main } from "./main-es";
import { shared } from "./shared-es";
import { deck } from "./deck-es";
import { reports } from "./reports-es";
import { overlay } from "./overlay-es";
import { look } from "./look-es";
export const es: Dict = {
  ...main,
  ...deck,
  ...reports,
  ...overlay,
  ...look,
  ...shared,
};
