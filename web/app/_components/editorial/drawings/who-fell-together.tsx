import { cn } from "../../ui";
import { Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  cases: readonly [what: string, why: string][];
  legend: readonly [on: string, off: string, pause: string];
}> = {
  "pt-BR": {
    title: "Veja quem caiu junto",
    cases: [
      [
        "Só uma caiu",
        "O problema está entre você e ela: a chave, o endereço ou a própria plataforma.",
      ],
      [
        "Todas caíram juntas",
        "É a sua internet. Se o PC inteiro travou, é o PC.",
      ],
      [
        "Todas foram pra tela de pausa",
        "O OBS parou de mandar a imagem. As plataformas continuam no ar.",
      ],
    ],
    legend: ["no ar", "caiu", "JÁ VOLTO"],
  },
  en: {
    title: "See who dropped together",
    cases: [
      [
        "Only one dropped",
        "The problem is between you and it: the key, the address or the platform itself.",
      ],
      [
        "They all dropped together",
        "It's your internet. If the whole PC froze, it's the PC.",
      ],
      [
        "They all went to the break screen",
        "OBS stopped sending the picture. The platforms are still on the air.",
      ],
    ],
    legend: ["on air", "dropped", "BE RIGHT BACK"],
  },
  es: {
    title: "Mira quién se cayó a la vez",
    cases: [
      [
        "Se cayó solo una",
        "El problema está entre tú y ella: la clave, la dirección o la propia plataforma.",
      ],
      [
        "Se cayeron todas a la vez",
        "Es tu internet. Si se congeló el PC entero, es el PC.",
      ],
      [
        "Todas pasaron a la pantalla de pausa",
        "OBS dejó de mandar la imagen. Las plataformas siguen al aire.",
      ],
    ],
    legend: ["al aire", "se cayó", "YA VUELVO"],
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;
const TICKS = 14;
const GAP = [6, 7, 8, 9];

export function WhoFellTogether({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-fell">
      <Title>{t.title}</Title>
      <div className="d-fell__cases">
        {t.cases.map(([what, why], index) => (
          <figure key={what}>
            <div aria-hidden="true">
              {IDS.map((id) => (
                <p key={id}>
                  <Platform id={id} bare />
                  <span>
                    {Array.from({ length: TICKS }, (_, i) => (
                      <i
                        key={i}
                        className={cn(
                          GAP.includes(i) &&
                            (index === 2
                              ? "is-pause"
                              : (index === 1 || id === "youtube") && "is-off"),
                        )}
                      />
                    ))}
                  </span>
                </p>
              ))}
            </div>
            <figcaption>
              <strong>{what}</strong> {why}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="d-legend">
        {t.legend.map((name, i) => (
          <span key={name}>
            <i className={["is-on", "is-off", "is-pause"][i]} /> {name}
          </span>
        ))}
      </p>
    </div>
  );
}
