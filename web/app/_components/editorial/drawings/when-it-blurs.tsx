import { cn } from "../../ui";
import { SCENE, Title, VIEWERS, type Copy, type DrawingProps } from "./parts";

interface Case {
  when: string;
  why: string;
  /** What is under each of the three pictures. */
  frames: readonly string[];
}

const CALM_AND_BUSY: Copy<readonly string[]> = {
  "pt-BR": ["parado", "agitado", "parado"],
  en: ["calm", "busy", "calm"],
  es: ["quieto", "agitado", "quieto"],
};

const PEOPLE = (locale: DrawingProps["locale"]) =>
  VIEWERS[locale].slice(0, 3).map(({ who }) => who);

const COPY: Copy<{ title: string; cases: readonly Case[] }> = {
  "pt-BR": {
    title: "Quando ela borra já diz o motivo",
    cases: [
      {
        when: "Só na correria",
        why: "Falta bitrate.",
        frames: CALM_AND_BUSY["pt-BR"],
      },
      {
        when: "O tempo todo",
        why: "A imagem sai pequena do OBS.",
        frames: CALM_AND_BUSY["pt-BR"],
      },
      {
        when: "Vai e volta",
        why: "A internet apertou.",
        frames: ["21h00", "21h10", "21h20"],
      },
      {
        when: "Só pra uma pessoa",
        why: "É o player dela.",
        frames: PEOPLE("pt-BR"),
      },
    ],
  },
  en: {
    title: "When it blurs tells you why",
    cases: [
      {
        when: "Only in the action",
        why: "Not enough bitrate.",
        frames: CALM_AND_BUSY.en,
      },
      {
        when: "All the time",
        why: "The picture leaves OBS small.",
        frames: CALM_AND_BUSY.en,
      },
      {
        when: "It comes and goes",
        why: "Shaky internet.",
        frames: ["9:00", "9:10", "9:20"],
      },
      {
        when: "Only for one person",
        why: "It's their player.",
        frames: PEOPLE("en"),
      },
    ],
  },
  es: {
    title: "El momento ya dice la causa",
    cases: [
      {
        when: "Solo en la acción",
        why: "Falta bitrate.",
        frames: CALM_AND_BUSY.es,
      },
      {
        when: "Todo el tiempo",
        why: "La imagen sale pequeña de OBS.",
        frames: CALM_AND_BUSY.es,
      },
      {
        when: "Va y vuelve",
        why: "Internet lenta.",
        frames: ["21:00", "21:10", "21:20"],
      },
      {
        when: "Solo para una persona",
        why: "Es su reproductor.",
        frames: PEOPLE("es"),
      },
    ],
  },
};

/** Which of the three pictures lost detail in each case, and whether the middle one is in the action. */
const LOOKS = [
  { blurry: [1], action: true },
  { blurry: [0, 1, 2], action: true },
  { blurry: [1], action: false },
  { blurry: [1], action: false },
] as const satisfies readonly { blurry: readonly number[]; action: boolean }[];

const picture = { backgroundImage: `url(${SCENE})` };

export function WhenItBlurs({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-blurs">
      <Title>{t.title}</Title>
      <ol>
        {t.cases.map(({ when, why, frames }, index) => {
          const { blurry, action } = LOOKS[index];
          return (
            <li key={when}>
              <p>
                <b>{when}</b> {why}
              </p>
              <div aria-hidden="true">
                {frames.map((under, at) => (
                  <span
                    key={at}
                    className={cn(
                      (blurry as readonly number[]).includes(at) && "is-blurry",
                      action && at === 1 && "is-moving",
                    )}
                  >
                    <i>
                      <i style={picture} />
                    </i>
                    {under}
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
