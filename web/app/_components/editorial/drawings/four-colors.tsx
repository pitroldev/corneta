import { Check, Eye, Minus, TriangleAlert } from "lucide-react";
import { Title, type Copy, type DrawingProps } from "./parts";

type Color = readonly [name: string, what: string, says: readonly string[]];

const COPY: Copy<{ title: string; colors: readonly Color[] }> = {
  "pt-BR": {
    title: "Leia pela cor primeiro",
    colors: [
      ["Verde", "Tudo certo.", ["no ar"]],
      [
        "Amarelo",
        "A Corneta está cuidando, ou vale uma olhada.",
        ["reconectando…", "perdendo imagem agora"],
      ],
      ["Vermelho", "Precisa de você.", ["fora do ar", "sem a imagem do OBS"]],
      ["Cinza", "Parada, ou ainda começando.", ["conectando…", "pausada"]],
    ],
  },
  en: {
    title: "Read the color first",
    colors: [
      ["Green", "All good.", ["on air"]],
      [
        "Yellow",
        "Corneta is on it, or it's worth a look.",
        ["reconnecting…", "losing picture right now"],
      ],
      ["Red", "It needs you.", ["off the air", "no picture from OBS"]],
      ["Gray", "Stopped, or still starting.", ["connecting…", "paused"]],
    ],
  },
  es: {
    title: "Lee primero el color",
    colors: [
      ["Verde", "Todo bien.", ["al aire"]],
      [
        "Amarillo",
        "Corneta se está encargando, o vale la pena mirar.",
        ["reconectando…", "perdiendo imagen ahora"],
      ],
      ["Rojo", "Te necesita.", ["fuera del aire", "sin la imagen de OBS"]],
      ["Gris", "Detenida, o todavía empezando.", ["conectando…", "pausada"]],
    ],
  },
};

const MARKS = [
  ["is-ok", Check],
  ["is-warn", Eye],
  ["is-bad", TriangleAlert],
  ["is-quiet", Minus],
] as const;

export function FourColors({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-colors">
      <Title>{t.title}</Title>
      <ul>
        {t.colors.map(([name, what, says], i) => {
          const [color, Mark] = MARKS[i]!;
          return (
            <li key={name} className={color}>
              <Mark aria-hidden="true" />
              <p>
                <strong>{name}.</strong> {what}
              </p>
              <p>
                {says.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
