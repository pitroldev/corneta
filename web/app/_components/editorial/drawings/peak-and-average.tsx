import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  peak: string;
  average: string;
  start: string;
  end: string;
  note: string;
}> = {
  "pt-BR": {
    title: "Quanta gente assistiu, numa live de exemplo",
    peak: "No pico",
    average: "Em média",
    start: "começo da live",
    end: "fim",
    note: "O pico é o ponto mais alto, e dura pouco. A média conta a live inteira, até as horas vazias.",
  },
  en: {
    title: "How many people watched, in an example stream",
    peak: "At peak",
    average: "On average",
    start: "start of the stream",
    end: "end",
    note: "The peak is the highest point, and it doesn't last long. The average counts the whole stream, quiet stretches included.",
  },
  es: {
    title: "Cuánta gente miró, en un stream de ejemplo",
    peak: "En el pico",
    average: "En promedio",
    start: "comienzo del stream",
    end: "final",
    note: "El pico es el punto más alto, y dura poco. El promedio cuenta todo el stream, hasta los ratos vacíos.",
  },
};

/** Viewers every ten minutes of a made-up stream. */
const VIEWERS = [12, 34, 58, 81, 96, 120, 148, 131, 110, 88, 64, 42];
const PEAK = Math.max(...VIEWERS);
const AVERAGE = Math.round(VIEWERS.reduce((a, b) => a + b) / VIEWERS.length);
const part = (n: number) => `${(n / PEAK) * 100}%`;

export function PeakAndAverage({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-peak">
      <Title>{t.title}</Title>
      <div className="d-peak__plot">
        {VIEWERS.map((n, i) => (
          <i
            key={i}
            className={cn(n === PEAK && "is-peak")}
            style={{ height: part(n) }}
          />
        ))}
        <p
          className="d-peak__top"
          style={{
            left: `${((VIEWERS.indexOf(PEAK) + 0.5) / VIEWERS.length) * 100}%`,
          }}
        >
          {t.peak} <b>{PEAK}</b>
        </p>
        <p className="d-peak__mean" style={{ bottom: part(AVERAGE) }}>
          <span>
            {t.average} <b>{AVERAGE}</b>
          </span>
        </p>
      </div>
      <p className="d-peak__time">
        <small>{t.start}</small>
        <small>{t.end}</small>
      </p>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
