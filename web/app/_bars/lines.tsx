export type Tone = "ink" | "brass" | "cream" | "night";

/**
 * A heading whose lines are chosen in the dictionary: "|" starts a new one and "¦" breaks it on
 * phones. Lines with a tone are solid blocks, so the bars can pass behind the words.
 */
export function Lines({
  text,
  tones = [],
}: {
  text: string;
  tones?: readonly Tone[];
}) {
  return text.split("|").map((line, i) => (
    <span key={line} data-tone={tones[i] ?? tones.at(-1)}>
      {i > 0 && " "}
      <Breaks text={line} />
    </span>
  ));
}

/** "|" breaks the line on wide screens and "¦" on phones. */
export function Breaks({ text }: { text: string }) {
  return text
    .split(/([|¦])/)
    .map((part, i) =>
      part === "|" ? (
        <br key={i} className="b-wide" />
      ) : part === "¦" ? (
        <br key={i} className="b-tall" />
      ) : (
        ` ${part} `
      ),
    );
}
