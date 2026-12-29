import {
  Coffee,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  MicOff,
} from "lucide-react";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  name: string;
  does: readonly [string, string, string, string];
}> = {
  "pt-BR": {
    title: "Um toque, quatro coisas em ordem",
    name: "Pausa rápida",
    does: [
      "A tela JÁ VOLTO entra na live.",
      "O seu microfone fica mudo.",
      "O chat recebe um aviso.",
      "O momento fica marcado.",
    ],
  },
  en: {
    title: "One tap, four things in order",
    name: "Quick break",
    does: [
      "The BE RIGHT BACK screen goes on air.",
      "Your microphone goes silent.",
      "The chat gets a note.",
      "The moment is marked.",
    ],
  },
  es: {
    title: "Un toque, cuatro cosas en orden",
    name: "Pausa rápida",
    does: [
      "La pantalla YA VUELVO entra al stream.",
      "Tu micrófono queda en silencio.",
      "El chat recibe un aviso.",
      "El momento queda marcado.",
    ],
  },
};

const MARKS = [ImageIcon, MicOff, MessageSquare, MapPin] as const;

export function ComboChain({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-combo">
      <Title>{t.title}</Title>
      <div>
        <p>
          <Coffee aria-hidden="true" />
          <b>{t.name}</b>
        </p>
        <ol>
          {MARKS.map((Icon, i) => (
            <li key={t.does[i]}>
              <i className="d-number">{i + 1}</i>
              <Icon aria-hidden="true" />
              <span>{t.does[i]}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
