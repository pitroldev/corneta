import type { BarId } from "@/app/_bars/bars";
import { Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  modes: readonly [name: string, note: string][];
  count: (n: number) => string;
  upright: string;
}> = {
  "pt-BR": {
    title:
      "Quantos vídeos seu PC prepara ao mesmo tempo, com quatro plataformas",
    modes: [
      ["Na lata", "Só o do OBS. O TikTok recebe a imagem deitada."],
      ["Esperto", "O do OBS e um em pé, pro TikTok."],
      [
        "Caprichado",
        "O do OBS e mais três. Twitch e Kick pedem a mesma imagem e dividem uma.",
      ],
    ],
    count: (n) => (n === 1 ? "1 vídeo" : `${n} vídeos`),
    upright: "em pé",
  },
  en: {
    title:
      "How many videos your PC makes at the same time, with four platforms",
    modes: [
      ["Straight up", "Only the one from OBS. TikTok gets the wide picture."],
      ["Smart", "The one from OBS and a vertical one for TikTok."],
      [
        "All out",
        "The one from OBS and three more. Twitch and Kick ask for the same picture and share one.",
      ],
    ],
    count: (n) => (n === 1 ? "1 video" : `${n} videos`),
    upright: "vertical",
  },
  es: {
    title:
      "Cuántos videos prepara tu PC al mismo tiempo, con cuatro plataformas",
    modes: [
      ["Tal cual", "Solo el de OBS. TikTok recibe la imagen horizontal."],
      ["Inteligente", "El de OBS y uno vertical para TikTok."],
      [
        "A medida",
        "El de OBS y tres más. Twitch y Kick piden la misma imagen y comparten una.",
      ],
    ],
    count: (n) => (n === 1 ? "1 video" : `${n} videos`),
    upright: "vertical",
  },
};

const REMADE: readonly (readonly BarId[])[][] = [
  [],
  [["tiktok"]],
  [["twitch", "kick"], ["youtube"], ["tiktok"]],
];

export function VideosAtOnce({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-videos">
      <Title>{t.title}</Title>
      {t.modes.map(([name, note], mode) => (
        <div key={name} className="d-videos__mode">
          <p>
            <b>{name}</b>
            <strong>{t.count(REMADE[mode].length + 1)}</strong>
          </p>
          <div className="d-videos__row">
            <span className="d-program">OBS</span>
            {REMADE[mode].map((ids) => (
              <span key={ids.join()} className="d-videos__one">
                {ids.map((id) => (
                  <Platform key={id} id={id} />
                ))}
                {ids.includes("tiktok") && <small>{t.upright}</small>}
              </span>
            ))}
          </div>
          <p className="d-note">{note}</p>
        </div>
      ))}
    </div>
  );
}
