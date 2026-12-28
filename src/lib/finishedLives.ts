import { api } from "./api";
import type { I18n } from "./i18n";
import type { LiveSummary } from "./types";

/**
 * Every finished live, newest first, for the screens that do not load the texts of the reports. Only
 * the demo needs those, to sum up its own lives, and it throws at the first one that is missing.
 */
export const finishedLives = (t: I18n["t"]): Promise<LiveSummary[]> =>
  api.listLives((key, vars) => {
    try {
      return t(key, vars);
    } catch {
      return key;
    }
  });
