import type { Copy, DrawingProps } from "./parts";
import { ScoreBars } from "./score-bars";

const COPY: Copy<{
  title: string;
  sub: string;
  best: string;
  cpu: string;
  heavy: string;
  gpu: string;
}> = {
  "pt-BR": {
    title: "1080p60 a 6.000 kbps, com cinco codificadores",
    sub: "Nota de nitidez nas piores cenas, média de oito jogos. Placa: RTX 4070 Ti.",
    best: "nítida a partir de 67",
    cpu: "processador",
    heavy: "processador, bem mais pesado",
    gpu: "placa de vídeo",
  },
  en: {
    title: "1080p60 at 6,000 kbps, with five encoders",
    sub: "Sharpness score in the worst scenes, average of eight games. Card: RTX 4070 Ti.",
    best: "sharp from 67 up",
    cpu: "processor",
    heavy: "processor, much heavier",
    gpu: "graphics card",
  },
  es: {
    title: "1080p60 a 6000 kbps, con cinco codificadores",
    sub: "Nota de nitidez en las peores escenas, promedio de ocho juegos. Tarjeta: RTX 4070 Ti.",
    best: "nítida desde 67",
    cpu: "procesador",
    heavy: "procesador, mucho más pesado",
    gpu: "tarjeta gráfica",
  },
};

/** From the same measurement as the quality chart. */
export function EncodersAt6({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <p className="d-title">{t.title}</p>
      <p className="d-note">{t.sub}</p>
      <ScoreBars
        locale={locale}
        best={t.best}
        names={138}
        rows={[
          { name: "x264 veryfast", note: t.cpu, score: 48.5, weak: true },
          { name: "NVENC H.264", note: t.gpu, score: 56.2 },
          { name: "x264 medium", note: t.heavy, score: 58.2 },
          { name: "NVENC HEVC", note: t.gpu, score: 61.8 },
          { name: "NVENC AV1", note: t.gpu, score: 65.1 },
        ]}
      />
    </div>
  );
}
