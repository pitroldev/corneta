export function matchesSetting(query: string, title: string, terms = "") {
  const normalize = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
  const corpus = normalize(title + " " + terms);
  return normalize(query)
    .split(/\s+/)
    .every((word) => corpus.includes(word));
}
