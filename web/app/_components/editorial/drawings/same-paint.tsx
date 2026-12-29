import type { CSSProperties } from "react";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{ lead: string; times: (n: string) => string; base: string }> =
  {
    "pt-BR": {
      lead: "Os mesmos 6.000 kbps, espalhados em cada formato",
      times: (n) => `${n}× mais dados por ponto`,
      base: "a tinta fica rala",
    },
    en: {
      lead: "The same 6,000 kbps, spread over each format",
      times: (n) => `${n}× more data per pixel`,
      base: "the paint gets thin",
    },
    es: {
      lead: "Los mismos 6000 kbps, repartidos en cada formato",
      times: (n) => `${n}× más datos por punto`,
      base: "la pintura queda aguada",
    },
  };

const FORMATS = [
  { name: "1080p60", points: 1920 * 1080 * 60 },
  { name: "1080p30", points: 1920 * 1080 * 30 },
  { name: "720p60", points: 1280 * 720 * 60 },
  { name: "720p30", points: 1280 * 720 * 30 },
];

/** Each square has the area of what its format sends every second, and all of them get the same drops of paint. */
export function SamePaint({ locale }: DrawingProps) {
  const t = COPY[locale];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const [{ points: most }] = FORMATS;
  return (
    <div className="d-paint">
      <p className="d-title">{t.lead}</p>
      <div className="d-paint__row">
        {FORMATS.map(({ name, points }) => (
          <div
            key={name}
            style={{ "--side": Math.sqrt(points / most) } as CSSProperties}
          >
            <span aria-hidden="true">
              {Array.from({ length: 25 }, (_, drop) => (
                <i key={drop} />
              ))}
            </span>
            <strong>{name}</strong>
            <small>
              {points === most ? t.base : t.times(number.format(most / points))}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}
