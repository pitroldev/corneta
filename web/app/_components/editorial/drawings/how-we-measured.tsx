import { Steps, type Told } from "./in-three-steps";
import { SCENE, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<Told & { rate: string; outOf: string }> = {
  "pt-BR": {
    title: "De onde sai a nota",
    steps: [
      ["O jogo gravado.", "Um trecho agitado, com a imagem perfeita."],
      ["O mesmo trecho, comprimido.", "Do jeito que o OBS faz na live."],
      ["A comparação.", "Quanto mais parecidos, maior a nota. 100 é igual."],
    ],
    rate: "6.000 kbps",
    outOf: "de 100",
  },
  en: {
    title: "Where the score comes from",
    steps: [
      ["The recorded game.", "A busy stretch, with a perfect picture."],
      [
        "The same stretch, compressed.",
        "The way OBS does it when you're live.",
      ],
      [
        "The comparison.",
        "The more alike they look, the higher the score. 100 is identical.",
      ],
    ],
    rate: "6,000 kbps",
    outOf: "out of 100",
  },
  es: {
    title: "De dónde sale la nota",
    steps: [
      ["El juego grabado.", "Un tramo movido, con la imagen perfecta."],
      ["El mismo tramo, comprimido.", "Como lo hace OBS en el stream."],
      [
        "La comparación.",
        "Cuanto más se parecen, más alta es la nota. 100 es idéntico.",
      ],
    ],
    rate: "6000 kbps",
    outOf: "de 100",
  },
};

export function HowWeMeasured({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <Steps
      {...t}
      pictures={[
        <span key="original" className="d-steps__card">
          <span style={{ backgroundImage: `url(${SCENE})` }} />
        </span>,
        <span key="compressed" className="d-steps__card is-worn">
          <span>
            <i style={{ backgroundImage: `url(${SCENE})` }} />
            <b>{t.rate}</b>
          </span>
        </span>,
        <span key="score" className="d-steps__score">
          <strong>56</strong> {t.outOf}
        </span>,
      ]}
    />
  );
}
