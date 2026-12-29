import type { CSSProperties } from "react";
import { SCENE, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  one: string;
  oneNote: string;
  two: string;
  twoNote: string;
  goes: string;
}> = {
  "pt-BR": {
    one: "1 quadro",
    oneNote:
      "Um pedaço em pé da imagem deitada. O que fica fora da moldura não aparece no celular.",
    two: "Câmera + jogo",
    twoNote: "Dois pedaços empilhados: sua câmera em cima e o jogo embaixo.",
    goes: "vira",
  },
  en: {
    one: "One frame",
    oneNote:
      "A vertical piece of the wide picture. What stays outside the frame doesn't show on the phone.",
    two: "Camera + game",
    twoNote:
      "Two pieces, one over the other: your camera on top and the game below.",
    goes: "becomes",
  },
  es: {
    one: "1 recuadro",
    oneNote:
      "Un trozo vertical de la imagen horizontal. Lo que queda fuera del marco no se ve en el teléfono.",
    two: "Cámara + juego",
    twoNote: "Dos trozos apilados: tu cámara arriba y el juego abajo.",
    goes: "queda así",
  },
};

/** Left, top, width and height of a cut, in percent of the wide picture. */
export type Cut = readonly [number, number, number, number];
const ONE: Cut = [17, 0, 31.64, 100];
export const CAMERA: Cut = [67, 2.5, 31.8, 36.4];
export const GAME: Cut = [12, 0, 48.7, 100];

/** Shows only that cut of the scene, filling its box. */
export const only = ([left, top, width, height]: Cut): CSSProperties => ({
  backgroundImage: `url(${SCENE})`,
  backgroundSize: `${10000 / width}% ${10000 / height}%`,
  backgroundPosition: `${width === 100 ? 0 : (left / (100 - width)) * 100}% ${height === 100 ? 0 : (top / (100 - height)) * 100}%`,
});

const at = ([left, top, width, height]: Cut): CSSProperties => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
  ...only([left, top, width, height]),
});

export function VerticalCrop({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-crops">
      {[
        { title: t.one, note: t.oneNote, cuts: [ONE] },
        { title: t.two, note: t.twoNote, cuts: [CAMERA, GAME] },
      ].map(({ title, note, cuts }) => (
        <section key={title}>
          <Title>{title}</Title>
          <div className="d-crop">
            <div
              className="d-crop__wide"
              style={{ backgroundImage: `url(${SCENE})` }}
            >
              {cuts.map((cut, index) => (
                <span key={cut[0]} style={at(cut)}>
                  {cuts.length > 1 ? <b>{index + 1}</b> : null}
                </span>
              ))}
            </div>
            <span className="d-crop__goes">{t.goes}</span>
            <div className="d-crop__tall" data-parts={cuts.length}>
              {cuts.map((cut, index) => (
                <span key={cut[0]} style={only(cut)}>
                  {cuts.length > 1 ? <b>{index + 1}</b> : null}
                </span>
              ))}
            </div>
          </div>
          <p className="d-note">{note}</p>
        </section>
      ))}
    </div>
  );
}
