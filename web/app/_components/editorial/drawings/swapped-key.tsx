import { Check, KeyRound, LockKeyholeOpen, RefreshCw, X } from "lucide-react";
import { Steps, type Told } from "./in-three-steps";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<Told & { old: string; fresh: string }> = {
  "pt-BR": {
    title: "Trocar a chave é como trocar a fechadura",
    steps: [
      [
        "Antes: a chave vazou.",
        "Quem anotou consegue entrar ao vivo no seu canal.",
      ],
      ["Você gera outra.", "A antiga para de valer."],
      [
        "Depois: só a nova abre.",
        "Cole ela na Corneta, e a live volta a funcionar.",
      ],
    ],
    old: "antiga",
    fresh: "nova",
  },
  en: {
    title: "Changing the key is like changing the lock",
    steps: [
      [
        "Before: the key leaked.",
        "Anyone who wrote it down can go live on your channel.",
      ],
      ["You make another one.", "The old one stops working."],
      [
        "After: only the new one opens.",
        "Paste it into Corneta, and your stream works again.",
      ],
    ],
    old: "old",
    fresh: "new",
  },
  es: {
    title: "Cambiar la clave es como cambiar la cerradura",
    steps: [
      [
        "Antes: la clave se filtró.",
        "Quien la anotó puede salir en vivo en tu canal.",
      ],
      ["Generas otra.", "La anterior deja de valer."],
      [
        "Después: solo abre la nueva.",
        "Pégala en Corneta, y el stream vuelve a funcionar.",
      ],
    ],
    old: "vieja",
    fresh: "nueva",
  },
};

export function SwappedKey({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <Steps
      {...t}
      pictures={[
        <span key="leaked" className="d-steps__pair">
          <KeyRound />
          <LockKeyholeOpen className="is-no" />
        </span>,
        <RefreshCw key="another" className="d-steps__icon" />,
        <span key="tried" className="d-steps__tries">
          <span>
            <KeyRound /> {t.old} <X className="is-no" />
          </span>
          <span>
            <KeyRound /> {t.fresh} <Check />
          </span>
        </span>,
      ]}
    />
  );
}
