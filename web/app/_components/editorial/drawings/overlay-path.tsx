import { Lane, Platform, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  comes: string;
  source: string;
  scene: string;
  note: string;
}> = {
  "pt-BR": {
    comes: "chat e alertas",
    source: "fonte Navegador",
    scene: "sua cena",
    note: "A fonte Navegador é uma janelinha dentro da cena do OBS que mostra uma página. A página vem da Corneta, do seu próprio PC.",
  },
  en: {
    comes: "chat and alerts",
    source: "Browser source",
    scene: "your scene",
    note: "A Browser source is a small window inside the OBS scene that shows a page. The page comes from Corneta, on your own PC.",
  },
  es: {
    comes: "chat y alertas",
    source: "fuente Navegador",
    scene: "tu escena",
    note: "La fuente Navegador es una ventanita dentro de la escena de OBS que muestra una página. La página viene de Corneta, en tu propio PC.",
  },
};

export function OverlayPath({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <div className="d-overlay">
        <div className="d-overlay__from">
          {(["twitch", "youtube", "kick"] as const).map((id) => (
            <Platform key={id} id={id} />
          ))}
        </div>
        <Lane>{t.comes}</Lane>
        <b className="d-program is-corneta">Corneta</b>
        <Lane>{t.source}</Lane>
        <div className="d-overlay__obs">
          <b className="d-program">OBS</b>
          <small>{t.scene}</small>
        </div>
      </div>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
