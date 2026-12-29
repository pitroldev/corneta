import { Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  yes: string;
  care: readonly [twitch: string, youtube: string, kick: string];
}> = {
  "pt-BR": {
    title: "Pode transmitir em outra plataforma ao mesmo tempo?",
    yes: "pode",
    care: [
      "Sem chamar o público pra ver em outro lugar. Sem mostrar na live o chat das outras.",
      "O canal precisa estar verificado e com a live liberada.",
      "Parceiros ligam o botão Multistreaming quando também estão na Twitch ou no YouTube.",
    ],
  },
  en: {
    title: "Can you stream on another platform at the same time?",
    yes: "yes",
    care: [
      "Without sending viewers to watch somewhere else. Without showing other platforms' chat on the stream.",
      "The channel has to be verified and allowed to go live.",
      "Partners turn on the Multistreaming toggle when they are also on Twitch or YouTube.",
    ],
  },
  es: {
    title: "¿Se puede transmitir en otra plataforma a la vez?",
    yes: "sí",
    care: [
      "Sin invitar al público a mirar en otro lugar. Sin mostrar en el stream el chat de las demás.",
      "El canal tiene que estar verificado y habilitado para transmitir.",
      "Los partners activan el interruptor Multistreaming cuando también están en Twitch o YouTube.",
    ],
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;

export function RulesByPlatform({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-rules">
      <Title>{t.title}</Title>
      <ul>
        {IDS.map((id, i) => (
          <li key={id}>
            <Platform id={id} />
            <b>{t.yes}</b>
            <span>{t.care[i]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
