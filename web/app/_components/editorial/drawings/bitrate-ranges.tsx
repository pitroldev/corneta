import type { CSSProperties } from "react";
import type { BarId } from "@/app/_bars/bars";
import { cn } from "../../ui";
import {
  colorsOf,
  Platform,
  Title,
  type Copy,
  type DrawingProps,
} from "./parts";

const COPY: Copy<{
  title: string;
  to: string;
  all: (n: string) => string;
  note: string;
}> = {
  "pt-BR": {
    title: "O que cada plataforma pede, em kbps",
    to: "a",
    all: (n) => `${n} serve pras três`,
    note: "De 720p a 30 FPS até 1080p a 60 FPS, em H.264. A da Kick é a faixa que ela aceita.",
  },
  en: {
    title: "What each platform asks for, in kbps",
    to: "to",
    all: (n) => `${n} fits all three`,
    note: "From 720p at 30 FPS up to 1080p at 60 FPS, in H.264. Kick's is the range it accepts.",
  },
  es: {
    title: "Lo que pide cada plataforma, en kbps",
    to: "a",
    all: (n) => `${n} sirve en todas`,
    note: "De 720p a 30 FPS hasta 1080p a 60 FPS, en H.264. El de Kick es el rango que acepta.",
  },
};

const RANGES: readonly [id: BarId, from: number, to: number][] = [
  ["twitch", 3000, 6000],
  ["youtube", 3000, 17000],
  ["kick", 1000, 8000],
];
const TOP = 18000;
const COMMON = 6000;
const at = (kbps: number) => `${(kbps / TOP) * 100}%`;

/** The official ranges read on 2026-12-28, with the bitrate that is inside all of them. */
export function BitrateRanges({ locale }: DrawingProps) {
  const t = COPY[locale];
  const number = new Intl.NumberFormat(locale);
  return (
    <div className="d-ranges">
      <Title>{t.title}</Title>
      <div className="d-ranges__rows">
        {RANGES.map(([id, from, to]) => (
          <div key={id} style={colorsOf(id)}>
            <Platform id={id} />
            <span className="d-ranges__track">
              <i style={{ left: at(from), width: at(to - from) }} />
              <b
                className={cn(to > TOP / 2 && "is-inside")}
                style={{ "--at": at(to) } as CSSProperties}
              >
                {number.format(from)} {t.to} {number.format(to)}
              </b>
            </span>
          </div>
        ))}
        <span
          className="d-ranges__line"
          style={{ "--at": COMMON / TOP } as CSSProperties}
        >
          <small>{t.all(number.format(COMMON))}</small>
        </span>
      </div>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
