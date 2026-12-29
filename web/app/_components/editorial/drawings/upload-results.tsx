import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  live: string;
  upload: string;
  missing: string;
  answers: readonly [says: string, then: string][];
}> = {
  "pt-BR": {
    title: "A Corneta dá uma destas três respostas",
    live: "o que a live usa",
    upload: "a sua subida",
    missing: "o que não cabe",
    answers: [
      ["sobra", "Pode ir. Você tem pelo menos 20% de folga."],
      [
        "no limite",
        "Cabe, mas qualquer oscilação trava a imagem. Diminua um pouco.",
      ],
      ["não alcança", "Vai travar. Diminua antes de entrar no ar."],
    ],
  },
  en: {
    title: "Corneta gives one of these three answers",
    live: "what the stream uses",
    upload: "your upload",
    missing: "what doesn't fit",
    answers: [
      ["plenty", "Go ahead. You have at least 20% to spare."],
      ["tight", "It fits, but any wobble freezes the picture. Lower it a bit."],
      ["not enough", "It will freeze. Lower it before you go live."],
    ],
  },
  es: {
    title: "Corneta da una de estas tres respuestas",
    live: "lo que usa el stream",
    upload: "tu subida",
    missing: "lo que no cabe",
    answers: [
      ["de sobra", "Adelante. Tienes al menos un 20 % de margen."],
      [
        "al límite",
        "Cabe, pero cualquier oscilación congela la imagen. Baja un poco.",
      ],
      ["no alcanza", "Se va a trabar. Baja antes de salir al aire."],
    ],
  },
};

/** How much of the upload the stream takes in each answer, in percent. */
const TAKES = [62, 93, 128] as const;

export function UploadResults({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-fits">
      <Title>{t.title}</Title>
      <ul>
        {t.answers.map(([says, then], i) => (
          <li key={says}>
            <b>{says}</b>
            <span className="d-fits__bar" aria-hidden="true">
              <i style={{ width: `${Math.min(TAKES[i], 100)}%` }} />
              <i
                className="is-missing"
                style={{ width: `${Math.max(TAKES[i] - 100, 0)}%` }}
              />
            </span>
            <span>{then}</span>
          </li>
        ))}
      </ul>
      <p className="d-legend">
        <span>
          <i className="is-upload" /> {t.upload}
        </span>
        <span>
          <i /> {t.live}
        </span>
        <span>
          <i className="is-missing" /> {t.missing}
        </span>
      </p>
    </div>
  );
}
