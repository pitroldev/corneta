import { Fragment } from "react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  minute: string;
  rows: readonly [string, string, string];
  read: string;
}> = {
  "pt-BR": {
    title: "Procure o que mudou no mesmo minuto",
    minute: "1h58",
    rows: ["Vídeo que sai", "Processador", "Placa de vídeo"],
    read: "Aqui só o vídeo que sai caiu, e o PC estava folgado. Foi a internet.",
  },
  en: {
    title: "Look for what changed in the same minute",
    minute: "1:58",
    rows: ["Video going out", "Processor", "Graphics card"],
    read: "Here only the video going out fell, and the PC had room to spare. It was the internet.",
  },
  es: {
    title: "Busca qué cambió en el mismo minuto",
    minute: "1:58",
    rows: ["Video que sale", "Procesador", "Tarjeta gráfica"],
    read: "Aquí solo cayó el video que sale, y el PC iba holgado. Fue el internet.",
  },
};

/** Heights of each bar, in percent. The bad minute is where the first row falls. */
const ROWS = [
  [
    82, 79, 81, 80, 83, 80, 78, 81, 82, 80, 79, 82, 80, 34, 12, 18, 41, 76, 81,
    80, 82, 79, 81, 80,
  ],
  [
    36, 40, 38, 35, 41, 39, 37, 42, 38, 36, 40, 39, 37, 38, 41, 39, 36, 38, 40,
    37, 39, 41, 38, 36,
  ],
  [
    52, 55, 58, 54, 51, 56, 59, 55, 53, 57, 54, 56, 58, 55, 53, 57, 54, 52, 56,
    58, 54, 55, 57, 53,
  ],
] as const;
const BAD = [13, 14, 15, 16] as const;

export function DropTimeline({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-drop">
      <Title>{t.title}</Title>
      <div>
        <b
          className="d-drop__minute"
          style={{ gridColumn: `${BAD[0] + 2} / ${BAD[3] + 3}` }}
        >
          {t.minute}
        </b>
        {ROWS.map((bars, row) => (
          <Fragment key={t.rows[row]}>
            <span>{t.rows[row]}</span>
            {bars.map((height, i) => (
              <i
                key={i}
                aria-hidden="true"
                className={cn(BAD.some((at) => at === i) && "is-then")}
              >
                <i
                  className={cn(row === 0 && height < 60 && "is-down")}
                  style={{ height: `${height}%` }}
                />
              </i>
            ))}
          </Fragment>
        ))}
      </div>
      <p className="d-note">{t.read}</p>
    </div>
  );
}
