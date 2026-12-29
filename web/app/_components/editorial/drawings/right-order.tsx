import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

interface Told {
  title: string;
  other: string;
  /** What each one does, in the order it is done. */
  turns: readonly {
    when: string;
    corneta: string;
    other: string;
    otherFirst?: boolean;
  }[];
}

const Order = ({ title, other, turns }: Told) => (
  <div className="d-order">
    <Title>{title}</Title>
    {turns.map((turn) => {
      const steps = [
        { who: "Corneta", does: turn.corneta },
        { who: other, does: turn.other },
      ];
      if (turn.otherFirst) steps.reverse();
      return (
        <div key={turn.when}>
          <p>{turn.when}</p>
          <ol>
            {steps.map(({ who, does }, i) => (
              <li key={who} className={cn(who === "Corneta" && "is-corneta")}>
                <i className="d-number">{i + 1}</i>
                <small>{who}</small>
                <b>{does}</b>
              </li>
            ))}
          </ol>
        </div>
      );
    })}
  </div>
);

const PROGRAM: Copy<Told> = {
  "pt-BR": {
    title: "Nas duas pontas, a Corneta vem primeiro",
    other: "Seu programa",
    turns: [
      {
        when: "Pra entrar no ar",
        corneta: "BORA AO VIVO",
        other: "Iniciar a transmissão",
      },
      {
        when: "Pra encerrar",
        corneta: "Cortar transmissão",
        other: "Parar a transmissão",
      },
    ],
  },
  en: {
    title: "At both ends, Corneta comes first",
    other: "Your program",
    turns: [
      { when: "To go live", corneta: "GO LIVE", other: "Start its stream" },
      { when: "To end", corneta: "Cut the stream", other: "Stop its stream" },
    ],
  },
  es: {
    title: "En las dos puntas, Corneta va primero",
    other: "Tu programa",
    turns: [
      {
        when: "Para salir en vivo",
        corneta: "¡VAMOS EN VIVO!",
        other: "Iniciar la transmisión",
      },
      {
        when: "Para terminar",
        corneta: "Cortar transmisión",
        other: "Detener la transmisión",
      },
    ],
  },
};

export const RightOrder = ({ locale }: DrawingProps) => (
  <Order {...PROGRAM[locale]} />
);

const INSTAGRAM: Copy<Told> = {
  "pt-BR": {
    title: "Pra começar, a Corneta vem primeiro. Pra terminar, o Instagram.",
    other: "Site do Instagram",
    turns: [
      {
        when: "Pra entrar no ar",
        corneta: "BORA AO VIVO",
        other: "Transmitir ao vivo",
      },
      {
        when: "Pra encerrar",
        corneta: "Cortar transmissão",
        other: "Encerrar vídeo ao vivo",
        otherFirst: true,
      },
    ],
  },
  en: {
    title: "To start, Corneta comes first. To end, Instagram does.",
    other: "Instagram's site",
    turns: [
      { when: "To go live", corneta: "GO LIVE", other: "Go live" },
      {
        when: "To end",
        corneta: "Cut the stream",
        other: "End live video",
        otherFirst: true,
      },
    ],
  },
  es: {
    title: "Para empezar, Corneta va primero. Para terminar, Instagram.",
    other: "Sitio de Instagram",
    turns: [
      {
        when: "Para salir en vivo",
        corneta: "¡VAMOS EN VIVO!",
        other: "Transmitir",
      },
      {
        when: "Para terminar",
        corneta: "Cortar transmisión",
        other: "Finalizar video en vivo",
        otherFirst: true,
      },
    ],
  },
};

export const InstagramOrder = ({ locale }: DrawingProps) => (
  <Order {...INSTAGRAM[locale]} />
);
