import type { Copy, DrawingProps } from "./parts";
import { ScoreBars } from "./score-bars";

const COPY: Copy<{ title: string; sub: string; best: string }> = {
  "pt-BR": {
    title: "Os mesmos 6.000 kbps, em quatro formatos",
    sub: "Nota de nitidez nas piores cenas. Menos pontos e menos quadros por segundo deixam mais dados pra cada um.",
    best: "nítida a partir de 67",
  },
  en: {
    title: "The same 6,000 kbps, in four formats",
    sub: "Sharpness score in the worst scenes. Fewer pixels and fewer frames per second leave more data for each one.",
    best: "sharp from 67 up",
  },
  es: {
    title: "Los mismos 6000 kbps, en cuatro formatos",
    sub: "Nota de nitidez en las peores escenas. Menos puntos y menos fotogramas por segundo dejan más datos para cada uno.",
    best: "nítida desde 67",
  },
};

/** NVENC at 6,000 kbps, from the same measurement as the quality chart. */
const FORMATS = [
  { name: "1080p60", score: 56.2, weak: true },
  { name: "720p60", score: 59.7 },
  { name: "1080p30", score: 64.9 },
  { name: "720p30", score: 66.7 },
];

export function FormatsAt6({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <p className="d-title">{t.title}</p>
      <p className="d-note">{t.sub}</p>
      <ScoreBars locale={locale} best={t.best} rows={FORMATS} />
    </div>
  );
}
