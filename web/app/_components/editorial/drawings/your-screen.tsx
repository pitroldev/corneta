import type { BarId } from "@/app/_bars/bars";
import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import {
  colorsOf,
  GAME,
  SCENE,
  VIEWERS,
  type Copy,
  type DrawingProps,
} from "./parts";

const COPY: Copy<{
  you: string;
  youNote: string;
  stream: string;
  streamNote: string;
  says: readonly [string, string, string];
}> = {
  "pt-BR": {
    you: "Seu monitor",
    youNote: "O jogo com o chat por cima.",
    stream: "O que a live mostra",
    streamNote: "Só o que está na cena do OBS. O chat fica com você.",
    says: ["boa noite!!", "sai peixe hoje?", "joga mais longe"],
  },
  en: {
    you: "Your monitor",
    youNote: "The game with the chat on top.",
    stream: "What the stream shows",
    streamNote: "Only what is in the OBS scene. The chat stays with you.",
    says: ["good evening!!", "any fish today?", "cast it further"],
  },
  es: {
    you: "Tu monitor",
    youNote: "El juego con el chat encima.",
    stream: "Lo que muestra el stream",
    streamNote:
      "Solo lo que está en la escena de OBS. El chat se queda contigo.",
    says: ["¡¡buenas noches!!", "¿hoy hay pez?", "lánzalo más lejos"],
  },
};

/** A few made-up messages on top of a picture, from three platforms or from just one. */
export const ChatBox = ({
  locale,
  says,
  only,
}: DrawingProps & {
  says: readonly [string, string, string];
  only?: BarId;
}) => (
  <div className="d-screens__chat">
    {says.map((said, index) => {
      const { id, who } = VIEWERS[locale][index];
      return (
        <p key={id} style={colorsOf(only ?? id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={PLATFORM_LOGOS[only ?? id]} />
          </svg>
          <span>
            <b>{who}</b> {said}
          </span>
        </p>
      );
    })}
  </div>
);

export function YourScreen({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-screens">
      <figure>
        <div
          className="d-screens__game"
          style={{ backgroundImage: `url(${GAME})` }}
        >
          <ChatBox locale={locale} says={t.says} />
        </div>
        <figcaption>
          <strong>{t.you}</strong> {t.youNote}
        </figcaption>
      </figure>
      <figure>
        <div
          className="d-screens__live"
          style={{ backgroundImage: `url(${SCENE})` }}
        />
        <figcaption>
          <strong>{t.stream}</strong> {t.streamNote}
        </figcaption>
      </figure>
    </div>
  );
}
