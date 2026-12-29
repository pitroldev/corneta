import { Globe, House } from "lucide-react";
import { Title, type Copy, type DrawingProps } from "./parts";

type Way = readonly [name: string, what: string];

const COPY: Copy<{
  title: string;
  home: string;
  internet: string;
  down: Way;
  up: Way;
}> = {
  "pt-BR": {
    title: "A mesma internet tem duas velocidades",
    home: "sua casa",
    internet: "internet",
    down: [
      "Descida",
      "Traz vídeos, jogos e sites pra você. É o número grande do plano.",
    ],
    up: ["Subida", "Leva a sua live pra fora. Costuma ser bem menor."],
  },
  en: {
    title: "The same internet has two speeds",
    home: "your place",
    internet: "internet",
    down: [
      "Download",
      "Brings videos, games and sites to you. It's the big number in your plan.",
    ],
    up: ["Upload", "Takes your stream out. It's usually much smaller."],
  },
  es: {
    title: "El mismo internet tiene dos velocidades",
    home: "tu casa",
    internet: "internet",
    down: [
      "Bajada",
      "Te trae videos, juegos y sitios. Es el número grande del plan.",
    ],
    up: ["Subida", "Lleva tu stream hacia afuera. Suele ser mucho menor."],
  },
};

export function TwoSpeeds({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-speeds">
      <Title>{t.title}</Title>
      <div>
        <span className="d-speeds__end">
          <House aria-hidden="true" />
          {t.home}
        </span>
        <span className="d-speeds__ways">
          <b className="is-down">{t.down[0]}</b>
          <b className="is-up">{t.up[0]}</b>
        </span>
        <span className="d-speeds__end">
          <Globe aria-hidden="true" />
          {t.internet}
        </span>
      </div>
      <ul>
        {[t.down, t.up].map(([name, what]) => (
          <li key={name}>
            <strong>{name}.</strong> {what}
          </li>
        ))}
      </ul>
    </div>
  );
}
