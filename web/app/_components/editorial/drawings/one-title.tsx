import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  once: string;
  fields: readonly [name: string, value: string][];
  takes: Record<"twitch" | "youtube" | "kick", string>;
}> = {
  "pt-BR": {
    title: "Você escreve uma vez, e cada uma recebe o que aceita",
    once: "na Corneta",
    fields: [
      ["Título", "Só saio com um peixe"],
      ["Jogo", "Pescaria"],
    ],
    takes: {
      twitch: "título, jogo e tags",
      youtube: "título e capa",
      kick: "título, jogo e tags",
    },
  },
  en: {
    title: "You write it once, and each one gets what it takes",
    once: "in Corneta",
    fields: [
      ["Title", "Not leaving without a fish"],
      ["Game", "Fishing"],
    ],
    takes: {
      twitch: "title, game and tags",
      youtube: "title and cover",
      kick: "title, game and tags",
    },
  },
  es: {
    title: "Lo escribes una vez, y cada una recibe lo que acepta",
    once: "en Corneta",
    fields: [
      ["Título", "No me voy sin un pez"],
      ["Juego", "Pesca"],
    ],
    takes: {
      twitch: "título, juego y etiquetas",
      youtube: "título y miniatura",
      kick: "título, juego y etiquetas",
    },
  },
};

export function OneTitle({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-title-once">
      <Title>{t.title}</Title>
      <div>
        <div>
          <small>{t.once}</small>
          <dl>
            {t.fields.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ul>
          {(["twitch", "youtube", "kick"] as const).map((id) => (
            <li key={id}>
              <Lane id={id} />
              <Platform id={id} bare />
              <span>{t.takes[id]}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
