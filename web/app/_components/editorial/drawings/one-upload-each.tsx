import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  local: string;
  cloud: string;
  pc: string;
  internet: string;
  server: string;
  each: string;
  localSum: string;
  localNote: string;
  cloudSum: string;
  cloudNote: string;
}> = {
  "pt-BR": {
    local: "Direto do seu PC",
    cloud: "Por um serviço na nuvem",
    pc: "Seu PC",
    internet: "sua internet",
    server: "Servidor do serviço",
    each: "6 Mbps",
    localSum: "18 Mbps de upload",
    localNote:
      "Um envio pra cada plataforma. Nada passa por servidor de terceiros.",
    cloudSum: "6 Mbps de upload",
    cloudNote:
      "Um envio só. O serviço copia pras outras, com as regras e o preço dele.",
  },
  en: {
    local: "Straight from your PC",
    cloud: "Through a cloud service",
    pc: "Your PC",
    internet: "your internet",
    server: "The service's server",
    each: "6 Mbps",
    localSum: "18 Mbps of upload",
    localNote:
      "One upload per platform. Nothing goes through a third party's server.",
    cloudSum: "6 Mbps of upload",
    cloudNote:
      "A single upload. The service copies it to the others, with its own rules and price.",
  },
  es: {
    local: "Directo desde tu PC",
    cloud: "Por un servicio en la nube",
    pc: "Tu PC",
    internet: "tu internet",
    server: "Servidor del servicio",
    each: "6 Mbps",
    localSum: "18 Mbps de subida",
    localNote:
      "Un envío para cada plataforma. Nada pasa por el servidor de un tercero.",
    cloudSum: "6 Mbps de subida",
    cloudNote:
      "Un solo envío. El servicio lo copia a las demás, con sus reglas y su precio.",
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;

export function OneUploadEach({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-uploads">
      <section>
        <Title>{t.local}</Title>
        <div className="d-uploads__row">
          <div className="d-pc">
            <small>{t.pc}</small>
            <b className="d-program">OBS</b>
            <b className="d-program is-corneta">Corneta</b>
          </div>
          <div className="d-uploads__lanes">
            <small>{t.internet}</small>
            {IDS.map((id) => (
              <Lane key={id} id={id}>
                {t.each}
              </Lane>
            ))}
          </div>
          <div className="d-uploads__ends">
            {IDS.map((id) => (
              <Platform key={id} id={id} />
            ))}
          </div>
        </div>
        <p className="d-sum">
          <strong>{t.localSum}</strong> {t.localNote}
        </p>
      </section>
      <section>
        <Title>{t.cloud}</Title>
        <div className="d-uploads__row is-cloud">
          <div className="d-pc">
            <small>{t.pc}</small>
            <b className="d-program">OBS</b>
          </div>
          <div className="d-uploads__lanes">
            <small>{t.internet}</small>
            <Lane>{t.each}</Lane>
          </div>
          <div className="d-server">{t.server}</div>
          <div className="d-uploads__fan" aria-hidden="true">
            {IDS.map((id) => (
              <Lane key={id} id={id} />
            ))}
          </div>
          <div className="d-uploads__ends">
            {IDS.map((id) => (
              <Platform key={id} id={id} />
            ))}
          </div>
        </div>
        <p className="d-sum">
          <strong>{t.cloudSum}</strong> {t.cloudNote}
        </p>
      </section>
    </div>
  );
}
