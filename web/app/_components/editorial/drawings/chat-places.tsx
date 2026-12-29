import { Headphones } from "lucide-react";
import { colorsOf, GAME, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  asks: string;
  places: readonly [name: string, when: string][];
}> = {
  "pt-BR": {
    title: "Três lugares pro chat, com um monitor só",
    asks: "sai peixe hoje?",
    places: [
      ["Por cima do jogo.", "Num canto da tela, sem tapar a ação."],
      ["No celular.", "Apoiado na mesa, com as letras grandes."],
      ["No fone.", "Uma voz lê as perguntas, só pra você."],
    ],
  },
  en: {
    title: "Three places for the chat, with a single monitor",
    asks: "any fish today?",
    places: [
      ["Over the game.", "In a corner of the screen, away from the action."],
      ["On your phone.", "Resting on the desk, with big letters."],
      ["In your headphones.", "A voice reads the questions, only to you."],
    ],
  },
  es: {
    title: "Tres lugares para el chat, con un solo monitor",
    asks: "¿hoy hay pez?",
    places: [
      [
        "Encima del juego.",
        "En una esquina de la pantalla, lejos de la acción.",
      ],
      ["En el teléfono.", "Apoyado en la mesa, con letras grandes."],
      ["En los auriculares.", "Una voz lee las preguntas, solo para ti."],
    ],
  },
};

const Lines = ({ count }: { count: number }) => (
  <span className="d-spots__lines">
    {Array.from({ length: count }, (_, i) => (
      <i
        key={i}
        style={colorsOf((["twitch", "youtube", "kick"] as const)[i % 3])}
      />
    ))}
  </span>
);

export function ChatPlaces({ locale }: DrawingProps) {
  const t = COPY[locale];
  const pictures = [
    <div
      key="game"
      className="d-spots__scene is-game"
      style={{ backgroundImage: `url(${GAME})` }}
      aria-hidden="true"
    >
      <Lines count={3} />
    </div>,
    <div key="phone" className="d-spots__scene is-phone" aria-hidden="true">
      <span>
        <Lines count={5} />
      </span>
    </div>,
    <div key="ears" className="d-spots__scene is-ears">
      <q>{t.asks}</q>
      <Headphones aria-hidden="true" />
    </div>,
  ];
  return (
    <div className="d-captures">
      <Title>{t.title}</Title>
      <div>
        {t.places.map(([name, when], index) => (
          <figure key={name}>
            {pictures[index]}
            <figcaption>
              <b>{name}</b> {when}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
