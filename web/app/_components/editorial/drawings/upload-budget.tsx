import type { CSSProperties } from "react";
import { colorsOf, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  unit: string;
  room: string;
  spare: string;
  note: string;
}> = {
  "pt-BR": {
    title: "Um upload medido de 25 Mbps, com três plataformas",
    unit: "Mbps",
    room: "folga de 20%",
    spare: "sobra",
    note: "A conta soma imagem e som de cada plataforma. A folga existe porque internet de casa oscila, e porque o jogo online também sobe dados.",
  },
  en: {
    title: "A measured upload of 25 Mbps, with three platforms",
    unit: "Mbps",
    room: "20% margin",
    spare: "spare",
    note: "The sum counts picture and sound for each platform. The margin is there because home internet wobbles, and because an online game uploads too.",
  },
  es: {
    title: "Una subida medida de 25 Mbps, con tres plataformas",
    unit: "Mbps",
    room: "margen de 20 %",
    spare: "sobra",
    note: "La cuenta suma imagen y sonido de cada plataforma. El margen existe porque el internet de casa varía, y porque el juego en línea también sube datos.",
  },
};

const EACH = 6.2;
const IDS = ["twitch", "youtube", "kick"] as const;
const USED = EACH * IDS.length;
const ROOM = USED * 0.2;
const UPLOAD = 25;

export function UploadBudget({ locale }: DrawingProps) {
  const t = COPY[locale];
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const share = (value: number) => ({ flexGrow: value }) as CSSProperties;
  return (
    <div className="d-budget">
      <p className="d-title">{t.title}</p>
      <div className="d-budget__bar">
        {IDS.map((id) => (
          <span key={id} style={{ ...share(EACH), ...colorsOf(id) }}>
            {number.format(EACH)}
          </span>
        ))}
        <span className="is-room" style={share(ROOM)}>
          {number.format(ROOM)}
        </span>
        <span className="is-spare" style={share(UPLOAD - USED - ROOM)}>
          {number.format(UPLOAD - USED - ROOM)}
        </span>
      </div>
      <p className="d-legend">
        <span>
          <i style={colorsOf("twitch")} /> Twitch
        </span>
        <span>
          <i style={colorsOf("youtube")} /> YouTube
        </span>
        <span>
          <i style={colorsOf("kick")} /> Kick
        </span>
        <span>
          <i className="is-room" /> {t.room}
        </span>
        <span>
          <i className="is-spare" /> {t.spare}
        </span>
      </p>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
