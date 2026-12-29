import { Platform, Title, type Copy, type DrawingProps } from "./parts";
import { ChatBox } from "./your-screen";

const COPY: Copy<{
  chat: string;
  panel: string;
  says: readonly [string, string, string];
  group: string;
  who: string;
}> = {
  "pt-BR": {
    chat: "No chat, passa voando",
    panel: "No painel, vira uma só",
    says: ["que jogo é esse?", "qual jogo é esse??", "QUE JOGO É ESSE?"],
    group: "Que jogo é esse?",
    who: "3 pessoas perguntaram",
  },
  en: {
    chat: "In the chat, it flies by",
    panel: "In the panel, it becomes one",
    says: ["what game is this?", "What game is this??", "WHAT GAME IS THIS?"],
    group: "What game is this?",
    who: "3 people asked",
  },
  es: {
    chat: "En el chat, pasa volando",
    panel: "En el panel, se vuelve una sola",
    says: ["¿qué juego es?", "q juego es??", "¿cuál es el juego?"],
    group: "¿Qué juego es?",
    who: "3 personas preguntaron",
  },
};

export function SameQuestion({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-ask">
      <figure>
        <figcaption>
          <Title>{t.chat}</Title>
        </figcaption>
        <ChatBox locale={locale} says={t.says} />
      </figure>
      <figure>
        <figcaption>
          <Title>{t.panel}</Title>
        </figcaption>
        <div className="d-ask__one">
          <b>3×</b>
          <p>
            <strong>{t.group}</strong>
            <span>
              {(["twitch", "youtube", "kick"] as const).map((id) => (
                <Platform key={id} id={id} bare />
              ))}
              {t.who}
            </span>
          </p>
        </div>
      </figure>
    </div>
  );
}
