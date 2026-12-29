import { Title, type Copy, type DrawingProps } from "./parts";
import { CAMERA, GAME, only } from "./vertical-crop";

const COPY: Copy<{
  title: string;
  covers: readonly string[];
  free: string;
  freeNote: string;
}> = {
  "pt-BR": {
    title: "O que o aplicativo cobre na tela do celular",
    covers: [
      "Nome do canal e quantas pessoas assistem.",
      "Curtir, comentar e compartilhar.",
      "Chat e título da live.",
    ],
    free: "O meio fica livre",
    freeNote: "Ponha aqui o seu rosto, a vida e o placar.",
  },
  en: {
    title: "What the app covers on a phone screen",
    covers: [
      "Channel name and how many people are watching.",
      "Like, comment and share.",
      "Chat and the stream's title.",
    ],
    free: "The middle stays free",
    freeNote: "Put your face, the health bar and the score here.",
  },
  es: {
    title: "Lo que la aplicación tapa en el teléfono",
    covers: [
      "Nombre del canal y cuánta gente mira.",
      "Me gusta, comentar y compartir.",
      "Chat y título del stream.",
    ],
    free: "El centro queda libre",
    freeNote: "Pon aquí tu cara, la vida y el marcador.",
  },
};

/** The zones have the same sizes as the ones in Corneta's framing screen. */
export function PhoneSafe({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-safe">
      <Title>{t.title}</Title>
      <div>
        <div className="d-safe__phone" aria-hidden="true">
          <span style={only(CAMERA)} />
          <span style={only(GAME)} />
          {t.covers.map((what, index) => (
            <b key={what}>
              <i className="d-number">{index + 1}</i>
            </b>
          ))}
        </div>
        <div>
          <ol>
            {t.covers.map((what, index) => (
              <li key={what}>
                <i className="d-number">{index + 1}</i>
                {what}
              </li>
            ))}
          </ol>
          <p>
            <b>{t.free}</b> {t.freeNote}
          </p>
        </div>
      </div>
    </div>
  );
}
