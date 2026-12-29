import { cn } from "../../ui";
import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  ends: readonly [what: string, why: string][];
}> = {
  "pt-BR": {
    title: "Pra onde vai a live de teste",
    ends: [
      ["Modo de teste.", "A Twitch recebe, mas o canal não aparece ao vivo."],
      ["Live privada.", "Só você abre. Precisa da conta conectada."],
      ["Fica pra live.", "Sem modo de teste. O TikTok e as outras também."],
    ],
  },
  en: {
    title: "Where the test stream goes",
    ends: [
      [
        "Test mode.",
        "Twitch receives it, but the channel doesn't show as live.",
      ],
      [
        "Private stream.",
        "Only you can open it. It needs the account connected.",
      ],
      [
        "Waits for the real one.",
        "No test mode. Same for TikTok and the others.",
      ],
    ],
  },
  es: {
    title: "Adónde va el stream de prueba",
    ends: [
      [
        "Modo de prueba.",
        "Twitch lo recibe, pero el canal no aparece en vivo.",
      ],
      ["Stream privado.", "Solo tú lo abres. Necesita la cuenta conectada."],
      [
        "Queda para el stream.",
        "Sin modo de prueba. TikTok y las demás también.",
      ],
    ],
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;

export function RehearsalRoute({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-route">
      <Title>{t.title}</Title>
      <div>
        <div className="d-route__from">
          <b className="d-program">OBS</b>
          <b className="d-program is-corneta">Corneta</b>
        </div>
        <ul>
          {IDS.map((id, i) => {
            const [what, why] = t.ends[i]!;
            return (
              <li key={id} className={cn(i === 2 && "is-none")}>
                {i === 2 ? <i aria-hidden="true" /> : <Lane id={id} />}
                <Platform id={id} bare />
                <span>
                  <b>{what}</b> {why}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
