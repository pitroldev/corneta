import { useMediaQuery } from "./useMediaQuery";

/** From here on the platforms, the chat and the questions fit side by side, with alerts below. */
const BIG_WINDOW = "(min-width: 1560px) and (min-height: 840px)";
export const useBigWindow = () => useMediaQuery(BIG_WINDOW);

/** What the size settings start with, so it is also what whoever never touched them has. */
const FACTORY_LETTERS = 14;
const BIG_LETTERS = 17;

/** The letters of the chat: bigger in the big window, unless the streamer chose a size. */
export const chatLetters = (chosen = FACTORY_LETTERS, big = false) =>
  big && chosen === FACTORY_LETTERS ? BIG_LETTERS : chosen;
