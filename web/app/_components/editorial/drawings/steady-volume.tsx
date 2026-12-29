import type { CSSProperties } from "react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  before: string;
  after: string;
  target: string;
  parts: readonly [string, string, string];
}> = {
  "pt-BR": {
    before: "Como sai do OBS",
    after: "Com o Volume certo",
    target: "volume escolhido",
    parts: ["você falando baixo", "o jogo explode", "você ri alto"],
  },
  en: {
    before: "As it leaves OBS",
    after: "With Steady volume",
    target: "the volume you picked",
    parts: ["you, speaking low", "the game blows up", "you, laughing out loud"],
  },
  es: {
    before: "Como sale de OBS",
    after: "Con Volumen parejo",
    target: "volumen elegido",
    parts: ["tú, hablando bajo", "el juego explota", "tú, riendo fuerte"],
  },
};

/** Heights in percent, twelve bars for each part; the second row is the first one brought to the target. */
const BEFORE = [
  [14, 20, 17, 24, 19, 26, 16, 22, 18, 25, 20, 15],
  [62, 92, 78, 100, 84, 96, 70, 88, 99, 74, 90, 66],
  [44, 60, 52, 70, 48, 64, 56, 72, 50, 62, 46, 54],
];
const AFTER = [
  [40, 50, 45, 55, 48, 57, 44, 52, 47, 56, 50, 42],
  [47, 59, 53, 62, 55, 60, 50, 57, 61, 51, 58, 48],
  [43, 54, 49, 60, 46, 56, 51, 61, 48, 55, 44, 50],
];

function Sound({
  parts,
  labels,
  target,
}: {
  parts: number[][];
  labels: readonly string[];
  target?: string;
}) {
  return (
    <div className={cn("d-sound", target && "is-steady")}>
      {parts.map((bars, part) => (
        <div key={labels[part]}>
          <span aria-hidden="true">
            {bars.map((height, i) => (
              <i key={i} style={{ "--h": `${height}%` } as CSSProperties} />
            ))}
          </span>
          <small>{labels[part]}</small>
        </div>
      ))}
      {target ? <b className="d-sound__target">{target}</b> : null}
    </div>
  );
}

export function SteadyVolume({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <section>
        <Title>{t.before}</Title>
        <Sound parts={BEFORE} labels={t.parts} />
      </section>
      <section>
        <Title>{t.after}</Title>
        <Sound parts={AFTER} labels={t.parts} target={t.target} />
      </section>
    </div>
  );
}
