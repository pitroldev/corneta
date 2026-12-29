import { Check, X } from "lucide-react";
import { GAME, Title, type Copy, type DrawingProps } from "./parts";
import { ChatBox } from "./your-screen";

type Mode = readonly [name: string, what: string];

const COPY: Copy<{
  title: string;
  full: Mode;
  borderless: Mode;
  says: readonly [string, string, string];
}> = {
  "pt-BR": {
    title: "O modo de tela do jogo decide se o chat aparece",
    full: [
      "Tela cheia",
      "O jogo fica com o monitor inteiro. Nada aparece por cima.",
    ],
    borderless: [
      "Janela sem borda",
      "Pra você parece igual, mas o chat pode ficar por cima.",
    ],
    says: ["oi!!", "e aí?", "kkkk"],
  },
  en: {
    title: "The game's screen mode decides whether the chat shows",
    full: [
      "Fullscreen",
      "The game takes the whole monitor. Nothing shows on top.",
    ],
    borderless: [
      "Borderless window",
      "It looks the same to you, but the chat can stay on top.",
    ],
    says: ["hi!!", "hey", "lol"],
  },
  es: {
    title: "El modo de pantalla del juego decide si el chat aparece",
    full: [
      "Pantalla completa",
      "El juego se queda con todo el monitor. Nada aparece encima.",
    ],
    borderless: [
      "Ventana sin bordes",
      "Para ti se ve igual, pero el chat puede quedarse encima.",
    ],
    says: ["¡hola!", "¿qué tal?", "jajaja"],
  },
};

export function WindowModes({ locale }: DrawingProps) {
  const t = COPY[locale];
  const mode = ([name, what]: Mode, works: boolean) => (
    <figure>
      <div
        className="d-screens__game d-modes__screen"
        style={{ backgroundImage: `url(${GAME})` }}
        aria-hidden="true"
      >
        {works && <ChatBox locale={locale} says={t.says} />}
        <i className={works ? "is-yes" : "is-no"}>
          {works ? <Check /> : <X />}
        </i>
      </div>
      <figcaption>
        <strong>{name}</strong> {what}
      </figcaption>
    </figure>
  );
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-screens d-modes">
        {mode(t.full, false)}
        {mode(t.borderless, true)}
      </div>
    </>
  );
}
