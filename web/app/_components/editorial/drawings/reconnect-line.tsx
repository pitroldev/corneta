import { cn } from "../../ui";
import { Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  notes: readonly [title: string, text: string][];
}> = {
  "pt-BR": {
    title: "Uma cai, e as outras seguem",
    notes: [
      ["A conexão cai.", "Só com uma plataforma, neste exemplo."],
      ["A Corneta liga de novo.", "Sozinha, quantas vezes precisar."],
      ["A live volta.", "Nas outras, ninguém percebeu nada."],
    ],
  },
  en: {
    title: "One drops, and the others carry on",
    notes: [
      ["The connection drops.", "With just one platform, in this example."],
      ["Corneta connects again.", "By itself, as many times as it takes."],
      ["The stream is back.", "On the others, nobody noticed a thing."],
    ],
  },
  es: {
    title: "Una se cae, y las demás siguen",
    notes: [
      ["Se cae la conexión.", "Con una sola plataforma, en este ejemplo."],
      ["Corneta conecta de nuevo.", "Sola, las veces que haga falta."],
      ["El stream vuelve.", "En las demás, nadie notó nada."],
    ],
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;
const TICKS = 24;
const FIRST = 8;
const LAST = 15;

export function ReconnectLine({ locale }: DrawingProps) {
  const t = COPY[locale];
  const at = (tick: number) => ({ left: `${(tick / TICKS) * 100}%` });
  return (
    <div className="d-fell d-again">
      <Title>{t.title}</Title>
      <div className="d-again__lines" aria-hidden="true">
        {IDS.map((id) => (
          <p key={id}>
            <Platform id={id} bare />
            <span>
              {Array.from({ length: TICKS }, (_, i) => (
                <i
                  key={i}
                  className={cn(
                    id === "youtube" && i >= FIRST && i <= LAST && "is-off",
                  )}
                />
              ))}
              {id === "youtube" && (
                <>
                  <b className="d-number" style={at(FIRST)}>
                    1
                  </b>
                  <b className="d-number" style={at((FIRST + LAST + 1) / 2)}>
                    2
                  </b>
                  <b className="d-number" style={at(LAST + 1)}>
                    3
                  </b>
                </>
              )}
            </span>
          </p>
        ))}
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
    </div>
  );
}
