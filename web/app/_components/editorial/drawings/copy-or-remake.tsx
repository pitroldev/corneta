import { cn } from "../../ui";
import { SCENE, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  copy: string;
  copyNote: string;
  remake: string;
  remakeNote: string;
  open: string;
  redo: string;
  load: string;
  same: string;
  other: string;
}> = {
  "pt-BR": {
    copy: "Mandar igual",
    copyNote:
      "Os dados do OBS seguem sem mudar nada. A imagem que chega é a mesma que saiu.",
    remake: "Refazer a imagem",
    remakeNote:
      "A Corneta abre a imagem e comprime de novo. Dá pra mudar tamanho, formato e bitrate, mas perde um pouco e usa a placa de vídeo ou o processador.",
    open: "abre",
    redo: "comprime de novo",
    load: "Peso no PC",
    same: "a mesma imagem",
    other: "uma imagem nova",
  },
  en: {
    copy: "Send it as is",
    copyNote:
      "The data from OBS goes through unchanged. The picture that arrives is the one that left.",
    remake: "Convert the picture",
    remakeNote:
      "Corneta opens the picture and compresses it again. That allows another size, shape and bitrate, but loses a little and uses the graphics card or the processor.",
    open: "opens it",
    redo: "compresses it again",
    load: "Load on the PC",
    same: "the same picture",
    other: "a new picture",
  },
  es: {
    copy: "Mandarla igual",
    copyNote:
      "Los datos de OBS siguen sin cambios. La imagen que llega es la misma que salió.",
    remake: "Rehacer la imagen",
    remakeNote:
      "Corneta abre la imagen y la comprime de nuevo. Así puede cambiar tamaño, formato y bitrate, pero pierde un poco y usa la tarjeta gráfica o el procesador.",
    open: "la abre",
    redo: "la comprime de nuevo",
    load: "Carga en el PC",
    same: "la misma imagen",
    other: "una imagen nueva",
  },
};

function Picture({ label, worn }: { label: string; worn?: boolean }) {
  return (
    <figure className={cn("d-remake__picture", worn && "is-worn")}>
      <span style={{ backgroundImage: `url(${SCENE})` }} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

const Load = ({ label, of }: { label: string; of: number }) => (
  <p className="d-load">
    {label}
    <span aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <i key={i} className={cn(i < of && "is-on")} />
      ))}
    </span>
  </p>
);

export function CopyOrRemake({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-remake">
      <section>
        <Title>{t.copy}</Title>
        <div className="d-remake__row">
          <Picture label="OBS" />
          <span className="d-remake__road" aria-hidden="true" />
          <Picture label={t.same} />
        </div>
        <Load label={t.load} of={0} />
        <p className="d-note">{t.copyNote}</p>
      </section>
      <section>
        <Title>{t.remake}</Title>
        <div className="d-remake__row">
          <Picture label="OBS" />
          <span className="d-remake__work">
            <b>{t.open}</b>
            <b>{t.redo}</b>
          </span>
          <Picture label={t.other} worn />
        </div>
        <Load label={t.load} of={3} />
        <p className="d-note">{t.remakeNote}</p>
      </section>
    </div>
  );
}
