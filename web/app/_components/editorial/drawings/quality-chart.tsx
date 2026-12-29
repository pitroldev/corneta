import { cn } from "../../ui";
import { type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  sub: string;
  easy: string;
  rush: string;
  sharp: string;
  axis: string;
  hint: string;
  aria: string;
}> = {
  "pt-BR": {
    title: "Nitidez em 1080p60, conforme o bitrate",
    sub: "Nota de 0 a 100 nas piores cenas, média de oito jogos.",
    easy: "borra fácil",
    rush: "borra na correria",
    sharp: "nítida",
    axis: "kbps",
    hint: "Passe o mouse ou toque pra ver os números.",
    aria: "Gráfico: a nota sobe com o bitrate, e o NVENC fica acima do x264 veryfast em todos os pontos.",
  },
  en: {
    title: "Sharpness at 1080p60, by bitrate",
    sub: "Score from 0 to 100 in the worst scenes, average of eight games.",
    easy: "blurs easily",
    rush: "blurs in the action",
    sharp: "sharp",
    axis: "kbps",
    hint: "Hover or tap to see the numbers.",
    aria: "Chart: the score grows with the bitrate, and NVENC stays above x264 veryfast at every point.",
  },
  es: {
    title: "Nitidez en 1080p60, según el bitrate",
    sub: "Nota de 0 a 100 en las peores escenas, promedio de ocho juegos.",
    easy: "borrosa a menudo",
    rush: "borrosa en la acción",
    sharp: "nítida",
    axis: "kbps",
    hint: "Pasa el mouse o toca para ver los números.",
    aria: "Gráfico: la nota sube con el bitrate, y NVENC queda por encima de x264 veryfast en todos los puntos.",
  },
};

/** Measured with VMAF on eight 1080p60 game recordings (5th percentile, RTX 4070 Ti, December 2026). */
const POINTS: readonly [kbps: number, nvenc: number, x264: number][] = [
  [2500, 33.5, 28.4],
  [3500, 42.1, 34.7],
  [4500, 48.5, 40.5],
  [5000, 51.5, 43.3],
  [6000, 56.2, 48.5],
  [8000, 63.1, 56.2],
  [9000, 66.3, 59.1],
  [12000, 71.8, 65.3],
];

const FROM = 2000;
const TO = 12500;
const LOW = 20;
const HIGH = 80;
const x = (kbps: number) => ((kbps - FROM) / (TO - FROM)) * 100;
const y = (score: number) => ((HIGH - score) / (HIGH - LOW)) * 100;
const path = (series: 1 | 2) =>
  POINTS.map((p, i) => `${i ? "L" : "M"}${x(p[0])} ${y(p[series])}`).join("");

export function QualityChart({ locale }: DrawingProps) {
  const t = COPY[locale];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  return (
    <div className="d-chart">
      <p className="d-title">{t.title}</p>
      <p className="d-note">{t.sub}</p>
      <div className="d-chart__plot" role="img" aria-label={t.aria}>
        <div className="d-chart__area">
          {(
            [
              [50, t.easy, "is-low"],
              [67, t.rush, ""],
              [HIGH, t.sharp, "is-high"],
            ] as const
          ).map(([score, label, tone], index) => (
            <span
              key={score}
              className={cn("d-chart__band", tone)}
              style={{
                top: `${y(score)}%`,
                bottom: `${100 - y([LOW, 50, 67][index])}%`,
              }}
            >
              <small>{label}</small>
            </span>
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path className="is-x264" d={path(2)} />
            <path className="is-nvenc" d={path(1)} />
          </svg>
          <b
            className="d-chart__name"
            style={{ left: `${x(12000)}%`, top: `${y(71.8)}%` }}
          >
            NVENC
          </b>
          <b
            className="d-chart__name is-below"
            style={{ left: `${x(12000)}%`, top: `${y(65.3)}%` }}
          >
            x264 veryfast
          </b>
          {POINTS.map(([kbps, nvenc, x264], index) => {
            const left = index ? (x(POINTS[index - 1][0]) + x(kbps)) / 2 : 0;
            const right =
              index < POINTS.length - 1
                ? (x(POINTS[index + 1][0]) + x(kbps)) / 2
                : 100;
            return (
              <span
                key={kbps}
                className={cn("d-chart__hit", x(kbps) > 60 && "is-right")}
                style={{ left: `${left}%`, width: `${right - left}%` }}
                tabIndex={0}
              >
                <i
                  style={{
                    left: `${((x(kbps) - left) / (right - left)) * 100}%`,
                  }}
                />
                <span className="d-chart__tip">
                  <strong>
                    {number.format(kbps)} {t.axis}
                  </strong>
                  <span>
                    <i className="is-nvenc" /> NVENC {number.format(nvenc)}
                  </span>
                  <span>
                    <i className="is-x264" /> x264 {number.format(x264)}
                  </span>
                </span>
              </span>
            );
          })}
        </div>
        <div className="d-chart__axis" aria-hidden="true">
          {[3000, 6000, 9000, 12000].map((kbps) => (
            <small key={kbps} style={{ left: `${x(kbps)}%` }}>
              {number.format(kbps)}
            </small>
          ))}
        </div>
      </div>
      <p className="d-chart__hint">{t.hint}</p>
    </div>
  );
}
