import type { ReactNode } from "react";
import { SCENE, Title, type Copy, type DrawingProps } from "./parts";
import { ChatBox } from "./your-screen";

const COPY: Copy<{
  title: string;
  says: readonly [string, string, string];
  alert: string;
  message: string;
  deaths: string;
  kinds: readonly [name: string, shows: string][];
}> = {
  "pt-BR": {
    title: "O que cada overlay põe na live",
    says: ["boa noite!!", "sai peixe hoje?", "joga mais longe"],
    alert: "lu_pesca se inscreveu!",
    message: "Que jogo é esse?",
    deaths: "Mortes",
    kinds: [
      ["Chat", "As mensagens, conforme chegam."],
      ["Alertas", "Seguidores, inscrições, doações e raids."],
      ["Mensagem na tela", "Uma só, a que você escolher no chat."],
      ["Contador", "Mortes, vitórias ou o que você quiser contar."],
    ],
  },
  en: {
    title: "What each overlay puts on your stream",
    says: ["good evening!!", "any fish today?", "cast it further"],
    alert: "lu_fishes subscribed!",
    message: "What game is this?",
    deaths: "Deaths",
    kinds: [
      ["Chat", "Messages, as they arrive."],
      ["Alerts", "Follows, subs, donations and raids."],
      ["On-screen message", "Just one, the one you pick in chat."],
      ["Counter", "Deaths, wins or anything you want to count."],
    ],
  },
  es: {
    title: "Qué pone cada overlay en el stream",
    says: ["¡¡buenas noches!!", "¿hoy hay pez?", "lánzalo más lejos"],
    alert: "¡lu_pesca se suscribió!",
    message: "¿Qué juego es?",
    deaths: "Muertes",
    kinds: [
      ["Chat", "Los mensajes, a medida que llegan."],
      ["Alertas", "Seguidores, suscripciones, donaciones y raids."],
      ["Mensaje en pantalla", "Uno solo, el que elijas en el chat."],
      ["Contador", "Muertes, victorias o lo que quieras contar."],
    ],
  },
};

export function OverlayKinds({ locale }: DrawingProps) {
  const t = COPY[locale];
  const pictures: readonly ReactNode[] = [
    <ChatBox key="chat" locale={locale} says={t.says} only="twitch" />,
    <b key="alert" className="d-kinds__alert">
      {t.alert}
    </b>,
    <b key="message" className="d-kinds__message">
      {t.message}
    </b>,
    <span key="counter" className="d-kinds__counter">
      {t.deaths} <b>13</b>
    </span>,
  ];
  return (
    <div className="d-kinds">
      <Title>{t.title}</Title>
      <div>
        {t.kinds.map(([name, shows], i) => (
          <figure key={name}>
            <div
              style={{ backgroundImage: `url(${SCENE})` }}
              aria-hidden="true"
            >
              {pictures[i]}
            </div>
            <figcaption>
              <b>{name}</b> {shows}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
