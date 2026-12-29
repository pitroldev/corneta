import { Check, X } from "lucide-react";
import { cn } from "../../ui";
import { GAME, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  main: string;
  other: string;
  game: string;
  apart: readonly [string, string];
  together: readonly [string, string];
}> = {
  "pt-BR": {
    title: "No notebook com duas placas, jogo e OBS precisam estar na mesma",
    main: "Placa principal",
    other: "Placa do processador",
    game: "Jogo",
    apart: ["Cada um numa placa", "tela preta"],
    together: ["Os dois na principal", "a imagem aparece"],
  },
  en: {
    title:
      "On a laptop with two cards, the game and OBS need to be on the same one",
    main: "Main card",
    other: "The processor's card",
    game: "Game",
    apart: ["One on each card", "black screen"],
    together: ["Both on the main one", "the picture shows"],
  },
  es: {
    title:
      "En un portátil con dos tarjetas, el juego y OBS tienen que estar en la misma",
    main: "Tarjeta principal",
    other: "Tarjeta del procesador",
    game: "Juego",
    apart: ["Cada uno en una tarjeta", "pantalla negra"],
    together: ["Los dos en la principal", "la imagen aparece"],
  },
};

export function TwoGpus({ locale }: DrawingProps) {
  const t = COPY[locale];
  const obs = <b className="d-program">OBS</b>;
  return (
    <div className="d-gpus">
      <Title>{t.title}</Title>
      <div>
        {[t.apart, t.together].map(([name, result], together) => (
          <figure key={name}>
            <div>
              <span>
                <small>{t.main}</small>
                <b
                  className="d-gpus__game"
                  style={{ backgroundImage: `url(${GAME})` }}
                >
                  <span>{t.game}</span>
                </b>
                {together ? obs : null}
              </span>
              <span>
                <small>{t.other}</small>
                {together ? null : obs}
              </span>
            </div>
            <figcaption className={cn(!together && "is-no")}>
              {together ? (
                <Check aria-hidden="true" />
              ) : (
                <X aria-hidden="true" />
              )}
              <span>
                {name}: <b>{result}</b>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
