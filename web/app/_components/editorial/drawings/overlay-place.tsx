import { SCENE, type Copy, type DrawingProps } from "./parts";
import { ChatBox } from "./your-screen";

const COPY: Copy<{
  says: readonly [string, string, string];
  alert: string;
  notes: readonly [title: string, text: string][];
}> = {
  "pt-BR": {
    says: ["boa noite!!", "sai peixe hoje?", "joga mais longe"],
    alert: "lu_pesca se inscreveu!",
    notes: [
      ["Alerta no alto.", "Aparece por poucos segundos e some."],
      ["Chat num canto parado.", "Longe da vida, do mapa e do placar do jogo."],
      ["Sua câmera fica livre.", "Nada por cima do seu rosto."],
    ],
  },
  en: {
    says: ["good evening!!", "any fish today?", "cast it further"],
    alert: "lu_fishes subscribed!",
    notes: [
      ["Alert at the top.", "It shows for a few seconds and goes away."],
      [
        "Chat in a quiet corner.",
        "Away from the game's health bar, map and score.",
      ],
      ["Your camera stays clear.", "Nothing over your face."],
    ],
  },
  es: {
    says: ["¡¡buenas noches!!", "¿hoy hay pez?", "lánzalo más lejos"],
    alert: "¡lu_pesca se suscribió!",
    notes: [
      ["Alerta arriba.", "Aparece unos segundos y se va."],
      [
        "Chat en una esquina tranquila.",
        "Lejos de la vida, el mapa y el marcador del juego.",
      ],
      ["Tu cámara queda libre.", "Nada encima de tu cara."],
    ],
  },
};

export function OverlayPlace({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <>
      <div
        className="d-place"
        style={{ backgroundImage: `url(${SCENE})` }}
        aria-hidden="true"
      >
        <b className="d-place__alert">{t.alert}</b>
        {/* Twitch does not allow a chat that mixes platforms on the stream. */}
        <ChatBox locale={locale} says={t.says} only="twitch" />
        {t.notes.map(([title], i) => (
          <i key={title} className="d-number">
            {i + 1}
          </i>
        ))}
      </div>
      <ol className="d-window__notes">
        {t.notes.map(([title, text], i) => (
          <li key={title}>
            <i className="d-number">{i + 1}</i>
            <span>
              <b>{title}</b> {text}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
