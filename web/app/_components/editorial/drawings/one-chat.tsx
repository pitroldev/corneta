import type { CSSProperties } from "react";
import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import { colorsOf, VIEWERS, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  apart: string;
  together: string;
  says: readonly [string, string, string, string];
}> = {
  "pt-BR": {
    apart: "Uma aba pra cada chat",
    together: "Tudo na mesma lista, na ordem em que chegou",
    says: ["boa noite!!", "sai peixe hoje?", "joga mais longe", "clipa isso"],
  },
  en: {
    apart: "One tab per chat",
    together: "All in the same list, in the order it arrived",
    says: ["good evening!!", "any fish today?", "cast it further", "clip that"],
  },
  es: {
    apart: "Una pestaña por chat",
    together: "Todo en la misma lista, en el orden en que llegó",
    says: [
      "¡¡buenas noches!!",
      "¿hoy hay pez?",
      "lánzalo más lejos",
      "haz clip",
    ],
  },
};

export function OneChat({ locale }: DrawingProps) {
  const t = COPY[locale];
  const viewers = VIEWERS[locale];
  const line = (index: number) => {
    const { id, who } = viewers[index];
    return (
      <p key={index} style={colorsOf(id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={PLATFORM_LOGOS[id]} />
        </svg>
        <span>
          <b>{who}</b> {t.says[index]}
        </span>
      </p>
    );
  };
  return (
    <div className="d-chats">
      <section>
        <p className="d-title">{t.apart}</p>
        <div className="d-chats__apart">
          {(["twitch", "youtube", "kick"] as const).map((id) => (
            <div key={id} style={colorsOf(id) as CSSProperties}>
              {viewers.map((entry, index) =>
                entry.id === id ? line(index) : null,
              )}
            </div>
          ))}
        </div>
      </section>
      <section>
        <p className="d-title">{t.together}</p>
        <div className="d-chats__one">{viewers.map((_, i) => line(i))}</div>
      </section>
    </div>
  );
}
