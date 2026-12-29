import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import { cn } from "../../ui";
import {
  colorsOf,
  Title,
  VIEWERS,
  type Copy,
  type DrawingProps,
} from "./parts";

const COPY: Copy<{
  title: string;
  panels: readonly [where: string, what: string, verdict: string][];
  says: readonly [string, string, string];
}> = {
  "pt-BR": {
    title: "Onde o chat das outras plataformas pode aparecer",
    panels: [
      ["No seu monitor", "O chat de todas, junto. Só você vê.", "pode"],
      ["Na live da Twitch", "Só o chat da própria Twitch.", "pode"],
      ["Na live da Twitch", "O chat das outras misturado.", "não pode"],
    ],
    says: ["boa noite!!", "sai peixe hoje?", "joga mais longe"],
  },
  en: {
    title: "Where the other platforms' chat may show up",
    panels: [
      [
        "On your monitor",
        "Everyone's chat, together. Only you see it.",
        "allowed",
      ],
      ["On the Twitch stream", "Only Twitch's own chat.", "allowed"],
      ["On the Twitch stream", "The others' chat mixed in.", "not allowed"],
    ],
    says: ["good evening!!", "any fish today?", "cast it further"],
  },
  es: {
    title: "Dónde puede aparecer el chat de las demás plataformas",
    panels: [
      ["En tu monitor", "El chat de todas, junto. Solo tú lo ves.", "se puede"],
      [
        "En el stream de Twitch",
        "Solo el chat de la propia Twitch.",
        "se puede",
      ],
      [
        "En el stream de Twitch",
        "El chat de las demás mezclado.",
        "no se puede",
      ],
    ],
    says: ["¡¡buenas noches!!", "¿hoy hay pez?", "lánzalo más lejos"],
  },
};

export function PrivateOrPublic({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-seen">
      <Title>{t.title}</Title>
      <div className="d-seen__panels">
        {t.panels.map(([where, what, verdict], panel) => (
          <figure key={what} className={cn(panel === 2 && "is-out")}>
            <figcaption>{where}</figcaption>
            <div>
              {VIEWERS[locale]
                .slice(0, panel === 1 ? 1 : 3)
                .map(({ id, who }, i) => (
                  <p key={id} style={colorsOf(id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={PLATFORM_LOGOS[id]} />
                    </svg>
                    <span>
                      <b>{who}</b> {t.says[i]}
                    </span>
                  </p>
                ))}
            </div>
            <p>
              <strong>{verdict}</strong> {what}
            </p>
          </figure>
        ))}
      </div>
    </div>
  );
}
