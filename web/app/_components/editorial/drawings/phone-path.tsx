import { Smartphone } from "lucide-react";
import { Lane, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  phone: string;
  wifi: string;
  pc: string;
  touch: string;
  state: string;
  note: string;
}> = {
  "pt-BR": {
    phone: "Seu celular",
    wifi: "Wi-Fi da sua casa",
    pc: "Seu PC",
    touch: "o toque no botão",
    state: "o estado da live",
    note: "O celular só aperta os botões. Quem manda a live é o PC: se a bateria acabar, a live continua.",
  },
  en: {
    phone: "Your phone",
    wifi: "Your home Wi-Fi",
    pc: "Your PC",
    touch: "the tap on a button",
    state: "how the stream is doing",
    note: "The phone only presses the buttons. The PC sends the stream: if the battery dies, the stream carries on.",
  },
  es: {
    phone: "Tu teléfono",
    wifi: "Wi-Fi de tu casa",
    pc: "Tu PC",
    touch: "el toque en el botón",
    state: "el estado del stream",
    note: "El teléfono solo pulsa los botones. Quien manda el stream es el PC: si se acaba la batería, el stream sigue.",
  },
};

export function PhonePath({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div>
      <div className="d-phone">
        <div className="d-phone__phone">
          <Smartphone aria-hidden="true" />
          <b>{t.phone}</b>
        </div>
        <div className="d-phone__air">
          <small>{t.wifi}</small>
          <Lane>{t.touch}</Lane>
          <Lane>{t.state}</Lane>
        </div>
        <div className="d-pc">
          <small>{t.pc}</small>
          <b className="d-program is-corneta">Corneta</b>
        </div>
      </div>
      <p className="d-note">{t.note}</p>
    </div>
  );
}
