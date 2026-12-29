import type { CSSProperties } from "react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  good: string;
  goodNote: string;
  auto: string;
  autoNote: string;
  key: string;
  other: string;
  arrives: string;
  seconds: (n: string) => string;
}> = {
  "pt-BR": {
    good: "Quadro-chave a cada 2 s",
    goodNote:
      "Quem abre a live espera no máximo 2 s pela imagem inteira. É o que Twitch, YouTube e Kick pedem.",
    auto: "Automático no OBS: um a cada 250 quadros",
    autoNote:
      "A 60 fps dá 4,2 s. A 30 fps, 8,3 s. A plataforma pode reclamar, e a volta da pausa demora mais.",
    key: "quadro-chave: a imagem inteira",
    other: "só o que mudou",
    arrives: "alguém abre a live aqui",
    seconds: (n) => `${n} s`,
  },
  en: {
    good: "A keyframe every 2 s",
    goodNote:
      "Whoever opens the stream waits 2 s at most for a whole picture. Twitch, YouTube and Kick ask for this.",
    auto: "Automatic in OBS: one every 250 frames",
    autoNote:
      "At 60 fps that is 4.2 s. At 30 fps, 8.3 s. The platform may complain, and coming back from a break takes longer.",
    key: "keyframe: the whole picture",
    other: "only what changed",
    arrives: "someone opens the stream here",
    seconds: (n) => `${n} s`,
  },
  es: {
    good: "Un fotograma clave cada 2 s",
    goodNote:
      "Quien abre el stream espera como máximo 2 s por la imagen entera. Es lo que piden Twitch, YouTube y Kick.",
    auto: "Automático en OBS: uno cada 250 fotogramas",
    autoNote:
      "A 60 fps son 4,2 s. A 30 fps, 8,3 s. La plataforma puede quejarse, y volver de la pausa tarda más.",
    key: "fotograma clave: la imagen entera",
    other: "solo lo que cambió",
    arrives: "alguien abre el stream aquí",
    seconds: (n) => `${n} s`,
  },
};

/** Eight and a bit seconds, five frames drawn for each. */
const PER_SECOND = 5;
const FRAMES = 43;
/** When the example viewer arrives, in seconds. */
const ARRIVES = 0.4;

export function Keyframes({ locale }: DrawingProps) {
  const t = COPY[locale];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <div className="d-keys">
      {[
        { title: t.good, note: t.goodNote, every: 10, wait: 2 - ARRIVES },
        { title: t.auto, note: t.autoNote, every: 21, wait: 4.2 - ARRIVES },
      ].map(({ title, note, every, wait }) => (
        <section key={title}>
          <Title>{title}</Title>
          <div className="d-keys__strip" aria-hidden="true">
            {Array.from({ length: FRAMES }, (_, frame) => (
              <i key={frame} className={cn(frame % every === 0 && "is-key")} />
            ))}
            <span
              className="d-keys__wait"
              style={
                {
                  left: `${((ARRIVES * PER_SECOND) / FRAMES) * 100}%`,
                  width: `${((wait * PER_SECOND) / FRAMES) * 100}%`,
                } as CSSProperties
              }
            >
              <b>{t.seconds(number.format(wait))}</b>
            </span>
          </div>
          <p className="d-note">{note}</p>
        </section>
      ))}
      <p className="d-legend">
        <span>
          <i className="is-key" /> {t.key}
        </span>
        <span>
          <i /> {t.other}
        </span>
        <span>
          <i className="is-wait" /> {t.arrives}
        </span>
      </p>
    </div>
  );
}
