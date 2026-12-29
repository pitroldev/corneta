import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  does: Record<"L" | "H" | "Y", string>;
  mac: string;
}> = {
  "pt-BR": {
    title: "Segure Ctrl e Alt e aperte a letra",
    does: {
      L: "Começa a live. Pra parar, aperte duas vezes.",
      H: "Mostra e esconde o chat por cima do jogo.",
      Y: "Muda o chat de canto.",
    },
    mac: "No Mac: Command+Option+L, Control+Option+H e Control+Option+Y.",
  },
  en: {
    title: "Hold Ctrl and Alt and press the letter",
    does: {
      L: "Starts the stream. To stop it, press twice.",
      H: "Shows and hides the chat over the game.",
      Y: "Moves the chat to another corner.",
    },
    mac: "On a Mac: Command+Option+L, Control+Option+H and Control+Option+Y.",
  },
  es: {
    title: "Mantén Ctrl y Alt y pulsa la letra",
    does: {
      L: "Empieza el stream. Para detenerlo, púlsalo dos veces.",
      H: "Muestra y oculta el chat encima del juego.",
      Y: "Cambia el chat de esquina.",
    },
    mac: "En Mac: Command+Option+L, Control+Option+H y Control+Option+Y.",
  },
};

const PRESS = ["L", "H", "Y"] as const;

/** A keyboard as wide as its box: a letter takes two of the 24 columns. */
export function Hotkeys({ locale }: DrawingProps) {
  const t = COPY[locale];
  const key = (name: string, column: string, held = false) => (
    <kbd
      key={column + name}
      style={{ gridColumn: column }}
      className={cn(
        held && "is-held",
        (PRESS as readonly string[]).includes(name) && "is-pressed",
      )}
    >
      {name}
    </kbd>
  );
  const row = (letters: string, first: number) =>
    [...letters].map((name, i) => key(name, `${first + i * 2} / span 2`));
  return (
    <div className="d-keyboard">
      <Title>{t.title}</Title>
      <div aria-hidden="true">
        <div>
          {key("", "1 / span 2")}
          {row("QWERTYUIOP", 3)}
          {key("", "23 / span 2")}
        </div>
        <div>
          {key("", "1 / span 3")}
          {row("ASDFGHJKL", 4)}
          {key("", "22 / span 3")}
        </div>
        <div>
          {key("Shift", "1 / span 4")}
          {row("ZXCVBNM", 5)}
          {key("", "19 / span 6")}
        </div>
        <div>
          {key("Ctrl", "1 / span 4", true)}
          {key("", "5 / span 2")}
          {key("Alt", "7 / span 3", true)}
          {key("", "10 / span 11")}
          {key("", "21 / span 4")}
        </div>
      </div>
      <ul>
        {PRESS.map((name) => (
          <li key={name}>
            <kbd>Ctrl</kbd>
            <kbd>Alt</kbd>
            <kbd className="is-pressed">{name}</kbd>
            <span>{t.does[name]}</span>
          </li>
        ))}
      </ul>
      <p className="d-note">{t.mac}</p>
    </div>
  );
}
