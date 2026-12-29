import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  asks: string;
  picture: string;
  notes: readonly [title: string, text: string][];
}> = {
  "pt-BR": {
    title: "Dois caminhos entre a Corneta e o OBS",
    asks: "“comece a transmitir”",
    picture: "imagem e som",
    notes: [
      [
        "O controle remoto, chamado WebSocket.",
        "Por ele, a Corneta aponta a transmissão e inicia o OBS.",
      ],
      [
        "O caminho da imagem, na porta 1935.",
        "Por ela, o vídeo sai do OBS e chega na Corneta.",
      ],
    ],
  },
  en: {
    title: "Two paths between Corneta and OBS",
    asks: "“start streaming”",
    picture: "picture and sound",
    notes: [
      [
        "The remote control, called WebSocket.",
        "Through it, Corneta points the stream and starts OBS.",
      ],
      [
        "The picture's path, on port 1935.",
        "Through it, the video leaves OBS and reaches Corneta.",
      ],
    ],
  },
  es: {
    title: "Dos caminos entre Corneta y OBS",
    asks: "“empieza a transmitir”",
    picture: "imagen y sonido",
    notes: [
      [
        "El control remoto, llamado WebSocket.",
        "Por ahí Corneta apunta la transmisión e inicia OBS.",
      ],
      [
        "El camino de la imagen, en el puerto 1935.",
        "Por ahí el video sale de OBS y llega a Corneta.",
      ],
    ],
  },
};

export function TwoDoors({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-paths">
        <b className="d-program is-corneta">Corneta</b>
        <div>
          <p>
            <i className="d-number">1</i>
            <span className="d-lane">{t.asks}</span>
          </p>
          <p className="is-back">
            <i className="d-number">2</i>
            <span className="d-lane">{t.picture}</span>
          </p>
        </div>
        <b className="d-program">OBS</b>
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
    </>
  );
}
