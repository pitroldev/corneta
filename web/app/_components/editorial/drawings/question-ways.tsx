import { Check, Headphones, Pin, Speaker, X } from "lucide-react";
import { SCENE, Title, type Copy, type DrawingProps } from "./parts";

const ON_AIR: Copy<{
  title: string;
  question: string;
  panel: string;
  stream: string;
}> = {
  "pt-BR": {
    title: "O alfinete leva a pergunta pra live",
    question: "Que jogo é esse?",
    panel: "No painel, você aperta o alfinete.",
    stream: "Quem assiste vê o que você está respondendo.",
  },
  en: {
    title: "The pin takes the question to your stream",
    question: "What game is this?",
    panel: "In the panel, you press the pin.",
    stream: "Viewers see what you're answering.",
  },
  es: {
    title: "El alfiler lleva la pregunta al stream",
    question: "¿Qué juego es?",
    panel: "En el panel, pulsas el alfiler.",
    stream: "Quien mira ve lo que estás respondiendo.",
  },
};

export function QuestionOnAir({ locale }: DrawingProps) {
  const t = ON_AIR[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-pin">
        <figure>
          <div className="d-pin__panel">
            <strong>{t.question}</strong>
            <Pin aria-hidden="true" />
          </div>
          <figcaption>{t.panel}</figcaption>
        </figure>
        <figure>
          <div
            className="d-pin__scene"
            style={{ backgroundImage: `url(${SCENE})` }}
          >
            <strong>{t.question}</strong>
          </div>
          <figcaption>{t.stream}</figcaption>
        </figure>
      </div>
    </>
  );
}

const HEARS: Copy<{
  title: string;
  mine: readonly [name: string, what: string];
  theirs: readonly [name: string, what: string];
}> = {
  "pt-BR": {
    title: "Escolha uma saída que o OBS não captura",
    mine: ["Fone separado", "Só você ouve a pergunta."],
    theirs: ["Saída capturada pelo OBS", "A live inteira ouve também."],
  },
  en: {
    title: "Pick an output that OBS doesn't capture",
    mine: ["Separate headphones", "Only you hear the question."],
    theirs: ["Output captured by OBS", "Your whole stream hears it too."],
  },
  es: {
    title: "Elige una salida que OBS no capture",
    mine: ["Auriculares aparte", "Solo tú oyes la pregunta."],
    theirs: ["Salida capturada por OBS", "Todo el stream la oye también."],
  },
};

export function WhoHears({ locale }: DrawingProps) {
  const t = HEARS[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <ul className="d-hears">
        <li>
          <Headphones aria-hidden="true" />
          <p>
            <b>{t.mine[0]}</b> {t.mine[1]}
          </p>
          <Check aria-hidden="true" />
        </li>
        <li className="is-no">
          <Speaker aria-hidden="true" />
          <p>
            <b>{t.theirs[0]}</b> {t.theirs[1]}
          </p>
          <X aria-hidden="true" />
        </li>
      </ul>
    </>
  );
}
