import { cn } from "../../ui";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  desktop: string;
  notes: readonly [title: string, text: string][];
}> = {
  "pt-BR": {
    title: "Mixer de áudio",
    desktop: "Áudio do desktop",
    notes: [
      [
        "A barra mexe quando chega som.",
        "Parada enquanto você fala, o OBS não está ouvindo o microfone.",
      ],
      [
        "O controle muda o volume.",
        "A sua voz deve chegar no fim do amarelo, e o jogo no começo dele.",
      ],
      ["O alto-falante vermelho está mudo.", "Clique nele pra ligar."],
    ],
  },
  en: {
    title: "Audio Mixer",
    desktop: "Desktop Audio",
    notes: [
      [
        "The bar moves when sound arrives.",
        "If it stays still while you talk, OBS can't hear the microphone.",
      ],
      [
        "The slider changes the volume.",
        "Your voice should reach the end of the yellow, and the game its beginning.",
      ],
      ["A red speaker is muted.", "Click it to turn it on."],
    ],
  },
  es: {
    title: "Mezclador de audio",
    desktop: "Audio del escritorio",
    notes: [
      [
        "La barra se mueve cuando llega sonido.",
        "Si se queda quieta mientras hablas, OBS no está oyendo el micrófono.",
      ],
      [
        "El control cambia el volumen.",
        "Tu voz debe llegar al final del amarillo, y el juego al comienzo.",
      ],
      ["El altavoz rojo está silenciado.", "Haz clic en él para activarlo."],
    ],
  },
};

const Speaker = ({ off = false }: { off?: boolean }) => (
  <svg viewBox="0 0 24 24" className={cn(off && "is-off")} aria-hidden="true">
    <path d="M3 9h4l5-4v14l-5-4H3z" />
    {off ? (
      <path d="m15 9 6 6m0-6-6 6" className="d-mixer__line" />
    ) : (
      <path
        d="M15 9.5a3.5 3.5 0 0 1 0 5M17.5 7a7 7 0 0 1 0 10"
        className="d-mixer__line"
      />
    )}
  </svg>
);

/** How far each source reaches, and where its slider sits, in percent. */
const SOURCES = [
  { level: 82, slider: 90 },
  { level: 62, slider: 74 },
  { level: 0, slider: 82, off: true },
] as const;

export function ObsMixer({ locale }: DrawingProps) {
  const t = COPY[locale];
  const names = ["Mic/Aux", t.desktop, "Mic/Aux 2"];
  return (
    <>
      <div className="d-window d-mixer">
        <p className="d-window__bar">
          <b>OBS</b> {t.title}
        </p>
        <div>
          {SOURCES.map((source, i) => {
            const off = "off" in source;
            return (
              <div key={names[i]}>
                <span>{names[i]}</span>
                <span className="d-mixer__meter" aria-hidden="true">
                  <i style={{ width: `${100 - source.level}%` }} />
                  {i === 0 ? <b className="d-number">1</b> : null}
                </span>
                <span className="d-mixer__slider" aria-hidden="true">
                  <i style={{ left: `${source.slider}%` }} />
                  {i === 1 ? <b className="d-number">2</b> : null}
                </span>
                <span className="d-mixer__speaker">
                  {off ? <b className="d-number">3</b> : null}
                  <Speaker off={off} />
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <ol className="d-window__notes">
        {t.notes.map(([title, text], i) => (
          <li key={title}>
            <i className="d-number">{i + 1}</i>
            <span>
              <b>{title}</b> {text}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}
