import { cn } from "../../ui";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{
  stops: readonly [string, string, string];
  here: string;
}> = {
  "pt-BR": {
    stops: ["Placa de vídeo", "Codificador", "Internet"],
    here: "o quadro se perde aqui",
  },
  en: {
    stops: ["Graphics card", "Encoder", "Internet"],
    here: "the frame gets lost here",
  },
  es: {
    stops: ["Tarjeta gráfica", "Codificador", "Internet"],
    here: "el fotograma se pierde aquí",
  },
};

/** The same three stops as the assembly line, with only the one at fault lit. */
const LostAt = ({ locale, stop }: DrawingProps & { stop: number }) => {
  const t = COPY[locale];
  return (
    <ol className="d-lost">
      {t.stops.map((name, i) => (
        <li key={name} className={cn(i === stop && "is-here")}>
          <i className="d-number">{i + 1}</i>
          <b>{name}</b>
          {i === stop && <small>{t.here}</small>}
        </li>
      ))}
    </ol>
  );
};

export const LostInRendering = ({ locale }: DrawingProps) => (
  <LostAt locale={locale} stop={0} />
);

export const LostInEncoding = ({ locale }: DrawingProps) => (
  <LostAt locale={locale} stop={1} />
);

export const LostInNetwork = ({ locale }: DrawingProps) => (
  <LostAt locale={locale} stop={2} />
);
