import { Eye, LockKeyhole } from "lucide-react";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{
  server: string;
  serverNote: string;
  key: string;
  keySample: string;
  keyNote: string;
}> = {
  "pt-BR": {
    server: "Endereço do servidor",
    serverNote:
      "Pra onde o vídeo vai. É o mesmo pra muita gente, e pode aparecer.",
    key: "Chave de transmissão",
    keySample: "live_••••••••••••",
    keyNote:
      "Diz que o canal é seu. Quem tem a chave entra no ar no seu lugar: trate como senha.",
  },
  en: {
    server: "Server address",
    serverNote:
      "Where the video goes. Many people share the same one, and it can be seen.",
    key: "Stream key",
    keySample: "live_••••••••••••",
    keyNote:
      "Proves the channel is yours. Whoever has it can go live as you: treat it like a password.",
  },
  es: {
    server: "Dirección del servidor",
    serverNote: "Adónde va el video. Mucha gente usa la misma, y se puede ver.",
    key: "Clave de transmisión",
    keySample: "live_••••••••••••",
    keyNote:
      "Dice que el canal es tuyo. Quien la tiene puede salir en vivo en tu lugar: trátala como una contraseña.",
  },
};

export function ServerAndKey({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-key">
      <section>
        <code>rtmp://live.twitch.tv/app</code>
        <p>
          <strong>
            <Eye aria-hidden="true" /> {t.server}
          </strong>
          {t.serverNote}
        </p>
      </section>
      <section className="is-secret">
        <code>{t.keySample}</code>
        <p>
          <strong>
            <LockKeyhole aria-hidden="true" /> {t.key}
          </strong>
          {t.keyNote}
        </p>
      </section>
    </div>
  );
}
