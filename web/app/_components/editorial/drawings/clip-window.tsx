import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  mark: string;
  markAt: string;
  markNote: string;
  chat: string;
  chatAt: string;
  chatNote: string;
  before: (s: number) => string;
  after: (s: number) => string;
}> = {
  "pt-BR": {
    mark: "Você marcou, ou alguém doou",
    markAt: "o aperto",
    markNote: "O bom costuma vir depois: o susto, o grito, o agradecimento.",
    chat: "O chat disparou",
    chatAt: "o pico do chat",
    chatNote:
      "A graça já passou quando o chat corre. Por isso o corte olha mais pra trás.",
    before: (s) => `${s} s antes`,
    after: (s) => `${s} s depois`,
  },
  en: {
    mark: "You marked it, or someone tipped",
    markAt: "the press",
    markNote:
      "The good part usually comes after: the scare, the scream, the thank you.",
    chat: "The chat took off",
    chatAt: "the chat peak",
    chatNote:
      "The fun is already over when the chat runs. So the clip looks further back.",
    before: (s) => `${s} s before`,
    after: (s) => `${s} s after`,
  },
  es: {
    mark: "Marcaste, o alguien donó",
    markAt: "el momento",
    markNote:
      "Lo bueno suele venir después: el susto, el grito, el agradecimiento.",
    chat: "El chat se disparó",
    chatAt: "el pico del chat",
    chatNote:
      "La gracia ya pasó cuando el chat corre. Por eso el clip mira más hacia atrás.",
    before: (s) => `${s} s antes`,
    after: (s) => `${s} s después`,
  },
};

/** Same numbers as EVENT_WINDOW and REACTION_WINDOW in the app. */
const WINDOWS = { mark: [15, 30], chat: [30, 15] } as const;

export function ClipWindow({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      {(
        [
          [t.mark, t.markAt, t.markNote, WINDOWS.mark],
          [t.chat, t.chatAt, t.chatNote, WINDOWS.chat],
        ] as const
      ).map(([title, at, note, [before, after]]) => (
        <section key={title}>
          <Title>{title}</Title>
          <div className={cn("d-clip", before > after && "is-later")}>
            <span>{t.before(before)}</span>
            <span>{t.after(after)}</span>
            <b>{at}</b>
          </div>
          <p className="d-note">{note}</p>
        </section>
      ))}
    </div>
  );
}
