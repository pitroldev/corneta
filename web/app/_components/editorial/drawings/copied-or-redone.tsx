import { Title, type Copy, type DrawingProps } from "./parts";
import { ScoreBars } from "./score-bars";

const COPY: Copy<{
  twitch: string;
  youtube: string;
  best: string;
  copied: string;
  redone: string;
  note: string;
}> = {
  "pt-BR": {
    twitch: "Na Twitch, com o OBS mandando 6 Mbps",
    youtube: "No YouTube, com o OBS mandando 12 Mbps",
    best: "nítida a partir de 67",
    copied: "Copiada",
    redone: "Refeita",
    note: "Nota de nitidez em 1080p60, nas piores cenas de oito jogos. Refazer usou o mesmo formato e a placa de vídeo.",
  },
  en: {
    twitch: "On Twitch, with OBS sending 6 Mbps",
    youtube: "On YouTube, with OBS sending 12 Mbps",
    best: "sharp from 67 up",
    copied: "Copied",
    redone: "Re-encoded",
    note: "Sharpness score at 1080p60, in the worst scenes of eight games. Converting kept the same format and used the graphics card.",
  },
  es: {
    twitch: "En Twitch, con OBS enviando 6 Mbps",
    youtube: "En YouTube, con OBS enviando 12 Mbps",
    best: "nítida desde 67",
    copied: "Copiada",
    redone: "Rehecha",
    note: "Nota de nitidez en 1080p60, en las peores escenas de ocho juegos. Rehacerla usó el mismo formato y la tarjeta gráfica.",
  },
};

/** From the same measurement as the quality chart: one compression against two. */
export function CopiedOrRedone({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-twice">
      {[
        { title: t.twitch, copied: 56.2, redone: 48.5 },
        { title: t.youtube, copied: 71.8, redone: 61.2 },
      ].map(({ title, copied, redone }) => (
        <section key={title}>
          <Title>{title}</Title>
          <ScoreBars
            locale={locale}
            best={t.best}
            names={108}
            rows={[
              { name: t.copied, score: copied },
              { name: t.redone, score: redone, weak: true },
            ]}
          />
        </section>
      ))}
      <p className="d-note">{t.note}</p>
    </div>
  );
}
