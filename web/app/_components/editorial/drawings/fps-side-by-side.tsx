import type { CSSProperties } from "react";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  pictures: (n: number) => string;
  note: string;
}> = {
  "pt-BR": {
    title: "Um objeto cruza a tela em um quinto de segundo",
    pictures: (n) => `${n} imagens no caminho`,
    note: "Mostrado dez vezes mais devagar. Com 30, cada pulo é o dobro do tamanho, e é isso que o olho sente em jogo rápido.",
  },
  en: {
    title: "Something crosses the screen in a fifth of a second",
    pictures: (n) => `${n} pictures along the way`,
    note: "Shown ten times slower. At 30, each jump is twice as long, and that is what the eye feels in a fast game.",
  },
  es: {
    title: "Un objeto cruza la pantalla en un quinto de segundo",
    pictures: (n) => `${n} imágenes en el camino`,
    note: "Mostrado diez veces más lento. Con 30, cada salto es el doble de largo, y eso es lo que nota el ojo en un juego rápido.",
  },
};

/** The same movement cut in twice as many pictures. */
export function FpsSideBySide({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-fps">
      <Title>{t.title}</Title>
      {[60, 30].map((fps) => {
        const steps = fps / 5;
        return (
          <div key={fps} className="d-fps__row">
            <p>
              <b>{fps} FPS</b> <small>{t.pictures(steps)}</small>
            </p>
            <div
              className="d-fps__track"
              style={{ "--steps": steps } as CSSProperties}
              aria-hidden="true"
            >
              {Array.from({ length: steps }, (_, i) => (
                <i
                  key={i}
                  style={{ left: `calc((100% - 30px) * ${i / (steps - 1)})` }}
                />
              ))}
              <span>
                <b />
              </span>
            </div>
          </div>
        );
      })}
      <p className="d-note">{t.note}</p>
    </div>
  );
}
