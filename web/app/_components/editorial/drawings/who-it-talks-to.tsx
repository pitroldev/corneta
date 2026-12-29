import {
  ChartNoAxesColumn,
  Download,
  Gauge,
  KeyRound,
  Radio,
  Smile,
} from "lucide-react";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  who: readonly [name: string, why: string, when: string][];
}> = {
  "pt-BR": {
    title: "Com quem a Corneta fala, e quando",
    who: [
      [
        "As suas plataformas",
        "Mandar o vídeo, ler o chat, trocar o título.",
        "na live",
      ],
      ["GitHub", "Ver se saiu versão nova e baixar.", "ao abrir"],
      [
        "Cloudflare",
        "Medir a sua internet, com dados sem conteúdo.",
        "quando você mede",
      ],
      [
        "corneta.live",
        "Terminar o login da Kick. Nada fica guardado lá.",
        "quando você entra",
      ],
      [
        "Twitch, 7TV, BTTV, FFZ",
        "Carregar emotes, selos e fotos do chat.",
        "com o chat ligado",
      ],
      [
        "PostHog",
        "Receber o aviso de falha e os dados de uso.",
        "dá pra desligar",
      ],
    ],
  },
  en: {
    title: "Who Corneta talks to, and when",
    who: [
      [
        "Your platforms",
        "Send the video, read chat, change the title.",
        "while live",
      ],
      ["GitHub", "See if there's a new version and download it.", "on opening"],
      [
        "Cloudflare",
        "Measure your internet, with filler data.",
        "when you measure",
      ],
      [
        "corneta.live",
        "Finish the Kick sign-in. Nothing is kept there.",
        "when you sign in",
      ],
      [
        "Twitch, 7TV, BTTV, FFZ",
        "Load emotes, badges and chat pictures.",
        "with chat on",
      ],
      [
        "PostHog",
        "Receive crash reports and usage data.",
        "you can turn it off",
      ],
    ],
  },
  es: {
    title: "Con quién habla Corneta, y cuándo",
    who: [
      [
        "Tus plataformas",
        "Enviar el video, leer el chat, cambiar el título.",
        "en el stream",
      ],
      ["GitHub", "Ver si salió una versión nueva y descargarla.", "al abrirse"],
      [
        "Cloudflare",
        "Medir tu internet, con datos sin contenido.",
        "cuando mides",
      ],
      [
        "corneta.live",
        "Terminar la entrada de Kick. No se guarda nada allí.",
        "cuando entras",
      ],
      [
        "Twitch, 7TV, BTTV, FFZ",
        "Cargar emotes, insignias y fotos del chat.",
        "con el chat conectado",
      ],
      [
        "PostHog",
        "Recibir los avisos de falla y los datos de uso.",
        "se puede desactivar",
      ],
    ],
  },
};

const PICTURES = [
  Radio,
  Download,
  Gauge,
  KeyRound,
  Smile,
  ChartNoAxesColumn,
] as const;

export function WhoItTalksTo({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-talks">
      <Title>{t.title}</Title>
      <ul>
        {t.who.map(([name, why, when], i) => {
          const Picture = PICTURES[i]!;
          return (
            <li key={name}>
              <Picture aria-hidden="true" />
              <p>
                <b>{name}</b> {why}
              </p>
              <small>{when}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
