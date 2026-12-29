import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  numbers: readonly [name: string, what: string][];
}> = {
  "pt-BR": {
    title: "O que cada número conta",
    numbers: [
      ["Mbps", "Quanto vídeo sai do seu PC por segundo."],
      ["fps", "Quantas imagens passam por segundo."],
      ["Quadros perdidos", "As imagens que não chegaram."],
    ],
  },
  en: {
    title: "What each number counts",
    numbers: [
      ["Mbps", "How much video leaves your PC per second."],
      ["fps", "How many pictures go by per second."],
      ["Frames lost", "The pictures that didn't arrive."],
    ],
  },
  es: {
    title: "Qué cuenta cada número",
    numbers: [
      ["Mbps", "Cuánto video sale de tu PC por segundo."],
      ["fps", "Cuántas imágenes pasan por segundo."],
      ["Cuadros perdidos", "Las imágenes que no llegaron."],
    ],
  },
};

const Strip = ({ count, lost = [] }: { count: number; lost?: number[] }) => (
  <span className="d-counts__strip">
    {Array.from({ length: count }, (_, i) => (
      <i key={i} className={cn(lost.includes(i) && "is-lost")} />
    ))}
  </span>
);

export function ThreeNumbers({ locale }: DrawingProps) {
  const t = COPY[locale];
  const pictures = [
    <span key="mbps" className="d-counts__sizes">
      <b>3 Mbps</b>
      <b>6 Mbps</b>
    </span>,
    <span key="fps" className="d-counts__rates">
      <small>30 fps</small>
      <Strip count={5} />
      <small>60 fps</small>
      <Strip count={10} />
    </span>,
    <span key="lost" className="d-counts__rates is-lost">
      <Strip count={10} lost={[4, 5, 8]} />
    </span>,
  ];
  return (
    <div className="d-captures d-counts">
      <Title>{t.title}</Title>
      <div>
        {t.numbers.map(([name, what], i) => (
          <figure key={name}>
            <div className="d-counts__scene" aria-hidden="true">
              {pictures[i]}
            </div>
            <figcaption>
              <b>{name}</b> {what}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
