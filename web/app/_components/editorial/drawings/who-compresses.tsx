import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  gpu: string;
  gpuNote: string;
  cpu: string;
  cpuNote: string;
  processor: string;
  card: string;
  part: string;
  game: string;
  stream: string;
  free: string;
}> = {
  "pt-BR": {
    gpu: "Com o codificador da placa de vídeo",
    gpuNote:
      "A live usa uma parte da placa que o jogo não usa. Os dois quase não se atrapalham.",
    cpu: "Com o x264, no processador",
    cpuNote:
      "A live e o jogo dividem o mesmo processador. Quando os dois pedem muito, os dois engasgam.",
    processor: "Processador",
    card: "Placa de vídeo",
    part: "parte de vídeo",
    game: "jogo",
    stream: "live",
    free: "parada",
  },
  en: {
    gpu: "With the graphics card's encoder",
    gpuNote:
      "The stream uses a part of the card the game doesn't. They barely get in each other's way.",
    cpu: "With x264, on the processor",
    cpuNote:
      "The stream and the game share the same processor. When both ask for a lot, both stutter.",
    processor: "Processor",
    card: "Graphics card",
    part: "video part",
    game: "game",
    stream: "stream",
    free: "idle",
  },
  es: {
    gpu: "Con el codificador de la tarjeta gráfica",
    gpuNote:
      "El stream usa una parte de la tarjeta que el juego no usa. Casi no se estorban.",
    cpu: "Con x264, en el procesador",
    cpuNote:
      "El stream y el juego comparten el mismo procesador. Cuando los dos piden mucho, los dos se traban.",
    processor: "Procesador",
    card: "Tarjeta gráfica",
    part: "parte de video",
    game: "juego",
    stream: "stream",
    free: "quieta",
  },
};

type Busy = "game" | "stream" | "free";

function Piece({
  name,
  of,
  words,
}: {
  name: string;
  of: readonly Busy[];
  words: Record<Busy, string>;
}) {
  return (
    <div className="d-who__piece">
      <small>{name}</small>
      <span>
        {of.map((busy) => (
          <b key={busy} className={cn(busy !== "game" && `is-${busy}`)}>
            {words[busy]}
          </b>
        ))}
      </span>
    </div>
  );
}

export function WhoCompresses({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-who">
      {[
        {
          title: t.gpu,
          note: t.gpuNote,
          processor: ["game"] as const,
          part: ["stream"] as const,
        },
        {
          title: t.cpu,
          note: t.cpuNote,
          processor: ["game", "stream"] as const,
          part: ["free"] as const,
        },
      ].map(({ title, note, processor, part }) => (
        <section key={title}>
          <Title>{title}</Title>
          <div className="d-who__row">
            <Piece name={t.processor} of={processor} words={t} />
            <Piece name={t.card} of={["game"]} words={t} />
            <Piece name={t.part} of={part} words={t} />
          </div>
          <p className="d-note">{note}</p>
        </section>
      ))}
    </div>
  );
}
