import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  levels: readonly [string, string, string];
  score: (n: string) => string;
  note: string;
}> = {
  "pt-BR": {
    title: "A mesma cena, com três notas",
    levels: ["borra fácil", "borra na correria", "nítida"],
    score: (n) => `Nota ${n}`,
    note: "É um desenho nosso, em movimento, comprimido de verdade em três níveis. Repare no contorno do olho e nos quadradinhos do céu.",
  },
  en: {
    title: "The same scene, with three scores",
    levels: ["blurs easily", "blurs in the action", "sharp"],
    score: (n) => `Score ${n}`,
    note: "It's a drawing of ours, moving, really compressed at three levels. Look at the outline of the eye and the little squares in the sky.",
  },
  es: {
    title: "La misma escena, con tres notas",
    levels: ["borrosa a menudo", "borrosa en la acción", "nítida"],
    score: (n) => `Nota ${n}`,
    note: "Es un dibujo nuestro, en movimiento, comprimido de verdad en tres niveles. Fíjate en el contorno del ojo y en los cuadraditos del cielo.",
  },
};

/** The VMAF of the exact frame in each picture. */
const SCORES = [38, 58, 79] as const;

export function ScoreLevels({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-levels">
      <Title>{t.title}</Title>
      <div>
        {SCORES.map((score, i) => (
          <figure key={score}>
            <span
              style={{
                backgroundImage: `url(/images/editorial/shared/example-score-${score}.webp)`,
              }}
            />
            <figcaption>
              <b>{t.score(String(score))}</b> {t.levels[i]}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
