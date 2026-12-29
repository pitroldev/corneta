import type { CSSProperties } from "react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  off: string;
  offNote: string;
  on: string;
  onNote: string;
  internet: string;
  stream: string;
  stuck: string;
}> = {
  "pt-BR": {
    off: "Sem a proteção",
    offNote:
      "A internet cai pra menos do que a live precisa, e a imagem trava até ela voltar.",
    on: "Com “Internet apertou” ligada",
    onNote:
      "A Corneta diminui a live pra caber na internet que sobrou. Quando a internet firma, ela sobe de novo aos poucos.",
    internet: "o que a sua internet aguenta",
    stream: "a live",
    stuck: "não cabe: trava",
  },
  en: {
    off: "Without the protection",
    offNote:
      "Your internet drops below what the stream needs, and the picture freezes until it recovers.",
    on: "With “Shaky internet” on",
    onNote:
      "Corneta shrinks the stream to fit the internet that's left. Once your internet steadies, it goes back up little by little.",
    internet: "what your internet can take",
    stream: "the stream",
    stuck: "doesn't fit: it freezes",
  },
  es: {
    off: "Sin la protección",
    offNote:
      "Internet cae por debajo de lo que el stream necesita, y la imagen se congela hasta que se recupera.",
    on: "Con “Internet lenta” activada",
    onNote:
      "Corneta reduce el stream para que quepa en lo que queda de internet. Cuando se estabiliza, vuelve a subir de a poco.",
    internet: "lo que aguanta tu internet",
    stream: "el stream",
    stuck: "no cabe: se congela",
  },
};

/** What the connection takes at each moment, in percent of the height of the strip. */
const INTERNET = [
  96, 100, 94, 98, 100, 95, 99, 97, 100, 96, 98, 78, 58, 52, 55, 50, 54, 51, 56,
  53, 57, 62, 80, 94, 98, 100, 96, 99, 95, 100, 97, 99, 96, 100, 98, 97,
];
const FULL = 72;
const HELD = INTERNET.map(() => FULL);
/** The cut comes a moment after the drop, and the climb back in steps after a steady stretch. */
const LOWERED = INTERNET.map((_, i) =>
  i < 13 ? FULL : i < 27 ? 43 : i < 30 ? 52 : i < 33 ? 61 : FULL,
);

function Strip({ stream }: { stream: number[] }) {
  return (
    <div className="d-shaky" aria-hidden="true">
      {stream.map((size, i) => (
        <span
          key={i}
          style={
            {
              "--net": `${INTERNET[i]}%`,
              "--size": `${size}%`,
            } as CSSProperties
          }
        >
          <i className={cn(size > INTERNET[i]! && "is-stuck")} />
        </span>
      ))}
    </div>
  );
}

export function ShakyInternet({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <section>
        <Title>{t.off}</Title>
        <Strip stream={HELD} />
        <p className="d-note">{t.offNote}</p>
      </section>
      <section>
        <Title>{t.on}</Title>
        <Strip stream={LOWERED} />
        <p className="d-note">{t.onNote}</p>
      </section>
      <p className="d-legend">
        <span>
          <i /> {t.internet}
        </span>
        <span>
          <i className="is-stream" /> {t.stream}
        </span>
        <span>
          <i className="is-key" /> {t.stuck}
        </span>
      </p>
    </div>
  );
}
