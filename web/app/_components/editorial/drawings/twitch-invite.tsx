import { Check, QrCode, X } from "lucide-react";
import { Platform, SCENE, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  banner: string;
  about: string;
  no: readonly [string, string];
  yes: readonly [string, string];
}> = {
  "pt-BR": {
    title: "Na Twitch, enquanto você está ao vivo",
    banner: "Vem ver no YouTube!",
    about: "Sobre o canal",
    no: [
      "Não pode",
      "convidar pra outro lugar: numa faixa, num QR, no título ou num comando do chat.",
    ],
    yes: ["Pode", "ter o link dos seus outros canais na página do canal."],
  },
  en: {
    title: "On Twitch, while you're live",
    banner: "Come watch on YouTube!",
    about: "About the channel",
    no: [
      "Not allowed:",
      "inviting people elsewhere, in a banner, a QR code, the title or a chat command.",
    ],
    yes: ["Allowed:", "linking your other channels on your channel page."],
  },
  es: {
    title: "En Twitch, mientras estás en vivo",
    banner: "¡Ven a verlo en YouTube!",
    about: "Acerca del canal",
    no: [
      "No se puede",
      "invitar a otro lugar: en un cartel, un QR, el título o un comando del chat.",
    ],
    yes: [
      "Se puede",
      "tener el enlace de tus otros canales en la página del canal.",
    ],
  },
};

export function TwitchInvite({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-invite">
      <Title>{t.title}</Title>
      <div>
        <figure>
          <div
            className="d-invite__stream"
            style={{ backgroundImage: `url(${SCENE})` }}
            aria-hidden="true"
          >
            <b>{t.banner}</b>
            <QrCode />
          </div>
          <figcaption className="is-no">
            <X aria-hidden="true" />
            <span>
              <b>{t.no[0]}</b> {t.no[1]}
            </span>
          </figcaption>
        </figure>
        <figure>
          <div className="d-invite__page">
            <small>{t.about}</small>
            <Platform id="youtube" />
            <Platform id="kick" />
          </div>
          <figcaption>
            <Check aria-hidden="true" />
            <span>
              <b>{t.yes[0]}</b> {t.yes[1]}
            </span>
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
