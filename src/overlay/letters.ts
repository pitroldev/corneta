const LETTER =
  /\p{RI}{2}|\p{ExtPict}(?:\p{EMod}|\ufe0f)?(?:\u200d\p{ExtPict}(?:\p{EMod}|\ufe0f)?)*|[^]\p{M}*/gu;

/** What a person sees as separate letters: an emoji made of several parts counts as one. */
export const letters = (text: string): string[] => text.match(LETTER) ?? [];
