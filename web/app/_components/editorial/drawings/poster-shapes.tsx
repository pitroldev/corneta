import { SCENE, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  hours: string;
  shapes: readonly [name: string, where: string][];
}> = {
  "pt-BR": {
    title: "A mesma imagem, em três formatos",
    hours: "horas no ar",
    shapes: [
      ["Feed", "Instagram, Facebook e LinkedIn."],
      ["Story", "Stories e status."],
      ["Quadrado", "X, Discord e grupos."],
    ],
  },
  en: {
    title: "The same image, in three shapes",
    hours: "hours on air",
    shapes: [
      ["Feed", "Instagram, Facebook and LinkedIn."],
      ["Story", "Stories and status."],
      ["Square", "X, Discord and group chats."],
    ],
  },
  es: {
    title: "La misma imagen, en tres formatos",
    hours: "horas al aire",
    shapes: [
      ["Feed", "Instagram, Facebook y LinkedIn."],
      ["Historia", "Historias y estados."],
      ["Cuadrado", "X, Discord y grupos."],
    ],
  },
};

/** Drawn to the same scale: all three are 1080 wide. */
const SIZES = [
  [1080, 1350],
  [1080, 1920],
  [1080, 1080],
] as const;

export function PosterShapes({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-posters">
        {t.shapes.map(([name, where], i) => {
          const [width, height] = SIZES[i]!;
          return (
            <figure key={name}>
              <div
                style={{ aspectRatio: `${width} / ${height}` }}
                aria-hidden="true"
              >
                <span style={{ backgroundImage: `url(${SCENE})` }} />
                <b>187</b>
                <small>{t.hours}</small>
              </div>
              <figcaption>
                <b>{name}</b>
                <small>
                  {width} × {height}
                </small>
                {where}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </>
  );
}
