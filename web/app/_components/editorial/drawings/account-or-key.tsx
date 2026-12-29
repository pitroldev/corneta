import { Check } from "lucide-react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  ways: readonly [key: string, account: string];
  can: readonly [string, string, string, string, string];
  yes: string;
  no: string;
}> = {
  "pt-BR": {
    title: "O que dá pra fazer com cada um",
    ways: ["Só a chave", "Com a conta"],
    can: [
      "Fazer a live",
      "Ler o chat",
      "Mudar título e jogo pela Corneta",
      "Responder e moderar",
      "Ver seguidor novo da Twitch",
    ],
    yes: "sim",
    no: "não",
  },
  en: {
    title: "What you can do with each",
    ways: ["Key only", "Signed in"],
    can: [
      "Go live",
      "Read the chat",
      "Change the title and game in Corneta",
      "Reply and moderate",
      "See new Twitch followers",
    ],
    yes: "yes",
    no: "no",
  },
  es: {
    title: "Qué puedes hacer con cada una",
    ways: ["Solo la clave", "Con la cuenta"],
    can: [
      "Hacer el stream",
      "Leer el chat",
      "Cambiar título y juego desde Corneta",
      "Responder y moderar",
      "Ver seguidores nuevos de Twitch",
    ],
    yes: "sí",
    no: "no",
  },
};

/** The key alone covers the first two. */
const WITH_KEY = 2;

export function AccountOrKey({ locale }: DrawingProps) {
  const t = COPY[locale];
  const mark = (has: boolean) => (
    <i className={cn(has && "is-yes")}>
      {has ? <Check aria-hidden="true" /> : null}
      <span className="sr-only">{has ? t.yes : t.no}</span>
    </i>
  );
  return (
    <div className="d-matrix">
      <Title>{t.title}</Title>
      <div>
        <span aria-hidden="true" />
        <b>{t.ways[0]}</b>
        <b>{t.ways[1]}</b>
        {t.can.map((what, index) => (
          <p key={what}>
            <span>{what}</span>
            {mark(index < WITH_KEY)}
            {mark(true)}
          </p>
        ))}
      </div>
    </div>
  );
}
