import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  pc: string;
  plugin: string;
  program: string;
  cloud: string;
  pluginBox: string;
  server: string;
  internet: string;
  pluginNote: string;
  programNote: string;
  cloudNote: string;
}> = {
  "pt-BR": {
    pc: "Seu PC",
    plugin: "1. Com um plugin no OBS",
    program: "2. Com um programa no PC",
    cloud: "3. Com um serviço na nuvem",
    pluginBox: "plugin",
    server: "Site do serviço",
    internet: "sua internet",
    pluginNote: "O próprio OBS manda uma cópia pra cada plataforma.",
    programNote:
      "O OBS manda uma vez, e o programa cuida das plataformas. É o que a Corneta faz.",
    cloudNote:
      "Seu PC manda uma vez só. O site copia pras outras e cobra pelos planos maiores.",
  },
  en: {
    pc: "Your PC",
    plugin: "1. With a plugin in OBS",
    program: "2. With a program on your PC",
    cloud: "3. With a cloud service",
    pluginBox: "plugin",
    server: "The service's site",
    internet: "your internet",
    pluginNote: "OBS itself sends a copy to each platform.",
    programNote:
      "OBS sends once, and the program looks after the platforms. That's what Corneta does.",
    cloudNote:
      "Your PC sends only once. The site copies it to the others and charges for the bigger plans.",
  },
  es: {
    pc: "Tu PC",
    plugin: "1. Con un plugin en OBS",
    program: "2. Con un programa en el PC",
    cloud: "3. Con un servicio en la nube",
    pluginBox: "plugin",
    server: "Sitio del servicio",
    internet: "tu internet",
    pluginNote: "El propio OBS manda una copia a cada plataforma.",
    programNote:
      "OBS manda una vez, y el programa se ocupa de las plataformas. Es lo que hace Corneta.",
    cloudNote:
      "Tu PC manda una sola vez. El sitio lo copia a las demás y cobra por los planes grandes.",
  },
};

const IDS = ["twitch", "youtube", "kick"] as const;

const Ends = () => (
  <div className="d-uploads__ends">
    {IDS.map((id) => (
      <Platform key={id} id={id} />
    ))}
  </div>
);

export function WaysToMultistream({ locale }: DrawingProps) {
  const t = COPY[locale];
  const three = (
    <div className="d-uploads__lanes">
      <small>{t.internet}</small>
      {IDS.map((id) => (
        <Lane key={id} id={id} />
      ))}
    </div>
  );
  return (
    <div className="d-uploads d-ways">
      <section>
        <Title>{t.plugin}</Title>
        <div className="d-uploads__row">
          <div className="d-pc">
            <small>{t.pc}</small>
            <b className="d-program d-ways__host">
              OBS <span>{t.pluginBox}</span>
            </b>
          </div>
          {three}
          <Ends />
        </div>
        <p className="d-note">{t.pluginNote}</p>
      </section>
      <section>
        <Title>{t.program}</Title>
        <div className="d-uploads__row">
          <div className="d-pc">
            <small>{t.pc}</small>
            <b className="d-program">OBS</b>
            <b className="d-program is-corneta">Corneta</b>
          </div>
          {three}
          <Ends />
        </div>
        <p className="d-note">{t.programNote}</p>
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
            <Lane />
          </div>
          <div className="d-server">{t.server}</div>
          <div className="d-uploads__fan" aria-hidden="true">
            {IDS.map((id) => (
              <Lane key={id} id={id} />
            ))}
          </div>
          <Ends />
        </div>
        <p className="d-note">{t.cloudNote}</p>
      </section>
    </div>
  );
}
