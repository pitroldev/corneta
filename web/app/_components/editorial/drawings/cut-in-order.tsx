import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  asks: string;
  answers: readonly [no: string, little: string, yes: string];
  cuts: readonly string[];
}> = {
  "pt-BR": {
    title: "Corte de cima pra baixo e pare quando a live ficar lisa",
    asks: "A plateia nota?",
    answers: ["não", "um pouco", "sim"],
    cuts: [
      "Limitar o FPS do jogo",
      "Comprimir na placa de vídeo",
      "Mandar a mesma imagem pra todas",
      "Tirar da cena o que não aparece",
      "Passar a live pra 30 FPS",
      "Passar a live pra 720p",
    ],
  },
  en: {
    title: "Cut from top to bottom and stop when the stream runs smooth",
    asks: "Do viewers notice?",
    answers: ["no", "a little", "yes"],
    cuts: [
      "Cap the game's FPS",
      "Compress on the graphics card",
      "Send the same picture to everyone",
      "Take out of the scene what doesn't show",
      "Take the stream down to 30 FPS",
      "Take the stream down to 720p",
    ],
  },
  es: {
    title: "Recorta de arriba abajo y para cuando el stream vaya fluido",
    asks: "¿El público lo nota?",
    answers: ["no", "un poco", "sí"],
    cuts: [
      "Limitar los FPS del juego",
      "Comprimir en la tarjeta gráfica",
      "Mandar la misma imagen a todas",
      "Quitar de la escena lo que no se ve",
      "Pasar el stream a 30 FPS",
      "Pasar el stream a 720p",
    ],
  },
};

/** How much each cut shows, in the order of the list. */
const SHOWS = [0, 0, 0, 0, 1, 2] as const;

export function CutInOrder({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-cuts">
      <Title>{t.title}</Title>
      <p className="d-cuts__asks">{t.asks}</p>
      <ol>
        {t.cuts.map((cut, i) => (
          <li key={cut}>
            <b>{cut}</b>
            <span className={cn("d-cuts__shows", `is-${SHOWS[i]}`)}>
              {t.answers[SHOWS[i]]}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
