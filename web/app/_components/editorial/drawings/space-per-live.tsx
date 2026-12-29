import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  each: string;
  limit: string;
  note: string;
  size: (gigabytes: number) => string;
  hour: (gigabytes: string) => string;
}> = {
  "pt-BR": {
    title: "Quanto ocupa uma live de 4 horas",
    each: "Bitrate no OBS",
    limit: "limite de fábrica: 20 GB",
    note: "Quando passa do limite, a gravação mais antiga sai pra dar lugar à nova.",
    size: (n) => `${n} GB`,
    hour: (n) => `${n} GB por hora`,
  },
  en: {
    title: "How much a 4-hour stream takes",
    each: "Bitrate in OBS",
    limit: "default limit: 20 GB",
    note: "Past the limit, the oldest recording goes to make room for the new one.",
    size: (n) => `${n} GB`,
    hour: (n) => `${n.replace(",", ".")} GB per hour`,
  },
  es: {
    title: "Cuánto ocupa un stream de 4 horas",
    each: "Bitrate en OBS",
    limit: "límite de fábrica: 20 GB",
    note: "Al pasar el límite, la grabación más antigua sale para dar lugar a la nueva.",
    size: (n) => `${n} GB`,
    hour: (n) => `${n} GB por hora`,
  },
};

const LIMIT = 20;

/** [Mbps, GB for four hours, GB for one hour] */
const LIVES = [
  [4, 7, "1,7"],
  [6, 10, "2,6"],
  [9, 15, "3,8"],
  [12, 20, "5,1"],
] as const;

export function SpacePerLive({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-space">
      <Title>{t.title}</Title>
      <p className="d-space__head">
        <span>{t.each}</span>
        <span>{t.limit}</span>
      </p>
      <ul>
        {LIVES.map(([mbps, size, hour]) => (
          <li key={mbps}>
            <b>{mbps} Mbps</b>
            <span>
              <i style={{ width: `${(size / LIMIT) * 100}%` }} />
              <span>
                <b>{t.size(size)}</b> <small>{t.hour(hour)}</small>
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
