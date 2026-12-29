import { cn } from "../../ui";
import { GAME, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  kinds: readonly [name: string, when: string][];
}> = {
  "pt-BR": {
    title: "O que cada captura do OBS pega do seu monitor",
    kinds: [
      ["Captura de jogo", "Só o jogo. Tente esta primeiro."],
      [
        "Captura de janela",
        "Uma janela só, de um programa ou de um jogo. Serve quando a de jogo fica preta.",
      ],
      [
        "Captura de monitor",
        "Tudo o que está na tela, até mensagem particular. Deixe por último.",
      ],
    ],
  },
  en: {
    title: "What each OBS capture takes from your monitor",
    kinds: [
      ["Game Capture", "Only the game. Try this one first."],
      [
        "Window Capture",
        "A single window, of a program or a game. Use it when the game one stays black.",
      ],
      [
        "Display Capture",
        "Everything on the screen, private messages included. Leave it for last.",
      ],
    ],
  },
  es: {
    title: "Qué toma de tu monitor cada captura de OBS",
    kinds: [
      ["Captura de juego", "Solo el juego. Prueba esta primero."],
      [
        "Captura de ventana",
        "Una sola ventana, de un programa o de un juego. Sirve cuando la de juego queda negra.",
      ],
      [
        "Captura de pantalla",
        "Todo lo que hay en la pantalla, hasta mensajes privados. Déjala para el final.",
      ],
    ],
  },
};

const AREAS = ["is-game", "is-window", "is-all"] as const;

export function CaptureChoice({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-captures">
      <Title>{t.title}</Title>
      <div>
        {t.kinds.map(([name, when], index) => (
          <figure key={name}>
            <div
              className={cn("d-captures__monitor", AREAS[index])}
              aria-hidden="true"
            >
              <span className="d-captures__game">
                <i style={{ backgroundImage: `url(${GAME})` }} />
              </span>
              <span className="d-captures__chat">
                <i />
                <i />
                <i />
              </span>
            </div>
            <figcaption>
              <b>{name}</b> {when}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
