import { cn } from "../../ui";
import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  pc: string;
  local: string;
  remote: string;
  address: string;
  key: string;
  secret: string;
  open: string;
}> = {
  "pt-BR": {
    title: "Onde cada um entra",
    pc: "Dentro do seu PC",
    local: "chave local",
    remote: "senha do WebSocket",
    address: "endereço do servidor",
    key: "chave de transmissão",
    secret: "segredo, não mostre",
    open: "não é segredo",
  },
  en: {
    title: "Where each one is used",
    pc: "Inside your PC",
    local: "local key",
    remote: "WebSocket password",
    address: "server address",
    key: "stream key",
    secret: "secret, don't show it",
    open: "not a secret",
  },
  es: {
    title: "Dónde se usa cada una",
    pc: "Dentro de tu PC",
    local: "clave local",
    remote: "contraseña del WebSocket",
    address: "dirección del servidor",
    key: "clave de transmisión",
    secret: "secreto, no lo muestres",
    open: "no es secreto",
  },
};

export function FourNames({ locale }: DrawingProps) {
  const t = COPY[locale];
  const lane = (name: string, how?: string) => (
    <span className={cn("d-names__lane", how)}>
      <b>{name}</b>
      <Lane />
    </span>
  );
  const corneta = <b className="d-program is-corneta">Corneta</b>;
  return (
    <div className="d-names">
      <Title>{t.title}</Title>
      <div className="d-names__row is-pc">
        <small>{t.pc}</small>
        <b className="d-program">OBS</b>
        <span>
          {lane(t.local)}
          {lane(t.remote, "is-secret is-back")}
        </span>
        {corneta}
      </div>
      <div className="d-names__row">
        {corneta}
        <span>
          {lane(t.address)}
          {lane(t.key, "is-secret")}
        </span>
        <Platform id="twitch" />
      </div>
      <p className="d-legend">
        <span>
          <i className="is-key" /> {t.secret}
        </span>
        <span>
          <i className="is-open" /> {t.open}
        </span>
      </p>
    </div>
  );
}
