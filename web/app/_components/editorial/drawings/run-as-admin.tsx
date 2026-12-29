import { Shield } from "lucide-react";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{
  open: string;
  run: string;
  notes: readonly [string, string, string];
}> = {
  "pt-BR": {
    open: "Abrir",
    run: "Executar como administrador",
    notes: [
      "Feche o OBS. Depois, clique no ícone dele com o botão direito do mouse.",
      "Escolha Executar como administrador.",
      "O Windows pergunta se pode. Aperte Sim.",
    ],
  },
  en: {
    open: "Open",
    run: "Run as administrator",
    notes: [
      "Close OBS. Then click its icon with the right mouse button.",
      "Choose Run as administrator.",
      "Windows asks if that's OK. Press Yes.",
    ],
  },
  es: {
    open: "Abrir",
    run: "Ejecutar como administrador",
    notes: [
      "Cierra OBS. Después, haz clic en su icono con el botón derecho del ratón.",
      "Elige Ejecutar como administrador.",
      "Windows pregunta si lo permites. Pulsa Sí.",
    ],
  },
};

/** The menu that Windows opens on a right click; the lines that don't matter here are blank. */
export function RunAsAdmin({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <>
      <div className="d-menu" aria-hidden="true">
        <span className="d-menu__icon">
          <i className="d-number">1</i>
          <b className="d-program">OBS</b>
          OBS Studio
        </span>
        <span className="d-menu__list">
          <span>{t.open}</span>
          <i />
          <span className="is-pick">
            <i className="d-number">2</i>
            <Shield />
            {t.run}
          </span>
          <i />
          <i />
        </span>
      </div>
      <ol className="d-window__notes">
        {t.notes.map((note, i) => (
          <li key={note}>
            <i className="d-number">{i + 1}</i>
            <span>{note}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
