import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  seen: string;
  stops: readonly {
    who: string;
    does: string;
    late: string;
    sign: string;
  }[];
}> = {
  "pt-BR": {
    seen: "No OBS:",
    title:
      "Cada quadro da live passa por três lugares, e pode se perder em qualquer um",
    stops: [
      {
        who: "Placa de vídeo",
        does: "monta a imagem",
        late: "Se o jogo ocupa a placa toda, a imagem não fica pronta.",
        sign: "demora na renderização",
      },
      {
        who: "Codificador",
        does: "comprime a imagem",
        late: "Se comprimir demora mais que um quadro, ele pula o próximo.",
        sign: "demora na codificação",
      },
      {
        who: "Internet",
        does: "leva até a plataforma",
        late: "Se a subida não dá conta, o quadro fica pelo caminho.",
        sign: "rede",
      },
    ],
  },
  en: {
    seen: "In OBS:",
    title:
      "Every frame of your stream goes through three places, and can get lost in any of them",
    stops: [
      {
        who: "Graphics card",
        does: "builds the picture",
        late: "If the game takes the whole card, the picture isn't ready.",
        sign: "rendering lag",
      },
      {
        who: "Encoder",
        does: "compresses the picture",
        late: "If compressing takes longer than a frame, it skips the next one.",
        sign: "encoding lag",
      },
      {
        who: "Internet",
        does: "carries it to the platform",
        late: "If your upload can't keep up, the frame is left on the way.",
        sign: "network",
      },
    ],
  },
  es: {
    seen: "En OBS:",
    title:
      "Cada fotograma del stream pasa por tres lugares y puede perderse en cualquiera",
    stops: [
      {
        who: "Tarjeta gráfica",
        does: "arma la imagen",
        late: "Si el juego ocupa toda la tarjeta, la imagen no queda lista.",
        sign: "retraso de procesamiento",
      },
      {
        who: "Codificador",
        does: "comprime la imagen",
        late: "Si comprimir tarda más que un fotograma, se salta el siguiente.",
        sign: "retraso en la codificación",
      },
      {
        who: "Internet",
        does: "la lleva a la plataforma",
        late: "Si la subida no alcanza, el fotograma se queda en el camino.",
        sign: "red",
      },
    ],
  },
};

const FRAMES = 6;
const LOST = 3;

/** The three places where a frame can get lost, in the order it goes through them. */
export function AssemblyLine({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-line">
      <Title>{t.title}</Title>
      <ol>
        {t.stops.map(({ who, does, late, sign }, i) => (
          <li key={who}>
            <p>
              <i className="d-number">{i + 1}</i>
              <span>
                <b>{who}</b> {does}
              </span>
            </p>
            <span className="d-line__belt" aria-hidden="true">
              {Array.from({ length: FRAMES }, (_, frame) => (
                <i key={frame} className={cn(frame === LOST && "is-lost")} />
              ))}
            </span>
            <p className="d-note">{late}</p>
            <p className="d-line__sign">
              <small>{t.seen}</small> <strong>{sign}</strong>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
