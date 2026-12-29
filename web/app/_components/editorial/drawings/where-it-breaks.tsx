import { cn } from "../../ui";
import type { Copy, DrawingProps } from "./parts";

type Stop = readonly [name: string, sign: string, look: string];

const COPY: Copy<{ sign: string; look: string; stops: readonly Stop[] }> = {
  "pt-BR": {
    sign: "O que você percebe",
    look: "Onde olhar",
    stops: [
      [
        "Jogo e PC",
        "O jogo engasga pra você também.",
        "O contador de FPS do próprio jogo.",
      ],
      [
        "OBS",
        "O jogo está liso, mas a live engasga.",
        "Painéis > Estatísticas, no OBS.",
      ],
      [
        "Corneta",
        "Aparece aviso de PC no limite.",
        "Qualidade: quantas imagens são refeitas.",
      ],
      [
        "Sua internet",
        "Duas ou mais plataformas perdem imagem juntas.",
        "Ao vivo > Internet > Medir agora.",
      ],
      [
        "Plataforma",
        "Só uma reconecta. As outras seguem.",
        "A linha dela no Ao vivo.",
      ],
      ["Quem assiste", "Só uma pessoa reclama.", "A internet e o player dela."],
    ],
  },
  en: {
    sign: "What you notice",
    look: "Where to look",
    stops: [
      [
        "Game and PC",
        "The game stutters for you too.",
        "The game's own FPS counter.",
      ],
      [
        "OBS",
        "The game is smooth, but the stream stutters.",
        "Docks > Stats, in OBS.",
      ],
      [
        "Corneta",
        "It warns that the PC is at its limit.",
        "Quality: how many pictures it converts.",
      ],
      [
        "Your internet",
        "Two or more platforms lose picture together.",
        "Live > Internet > Measure now.",
      ],
      [
        "Platform",
        "Only one reconnects. The others carry on.",
        "Its line in Live.",
      ],
      ["Viewer", "Only one person complains.", "Their internet and player."],
    ],
  },
  es: {
    sign: "Lo que notas",
    look: "Dónde mirar",
    stops: [
      [
        "Juego y PC",
        "El juego también se te traba a ti.",
        "El contador de FPS del propio juego.",
      ],
      [
        "OBS",
        "El juego va fluido, pero el stream se traba.",
        "Paneles > Estadísticas, en OBS.",
      ],
      [
        "Corneta",
        "Avisa que el PC está al límite.",
        "Calidad: cuántas imágenes se rehacen.",
      ],
      [
        "Tu internet",
        "Dos o más plataformas pierden imagen juntas.",
        "En vivo > Internet > Medir ahora.",
      ],
      [
        "Plataforma",
        "Solo una reconecta. Las demás siguen.",
        "Su línea en En vivo.",
      ],
      [
        "Quien mira",
        "Solo una persona se queja.",
        "Su internet y su reproductor.",
      ],
    ],
  },
};

export function WhereItBreaks({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-stops">
      <p className="d-stops__head" aria-hidden="true">
        <span>{t.sign}</span>
        <span>{t.look}</span>
      </p>
      <ol>
        {t.stops.map(([name, sign, look]) => (
          <li key={name}>
            <b
              className={cn(
                "d-stops__name",
                name === "Corneta" && "is-corneta",
              )}
            >
              {name}
            </b>
            <span>{sign}</span>
            <span className="d-stops__look">{look}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
