import { Lane, Platform, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{ before: string; after: string; inside: string }> = {
  "pt-BR": {
    before: "Antes: o OBS manda direto pra uma plataforma",
    after: "Depois: o OBS manda pra Corneta, e ela manda pra todas",
    inside: "dentro do seu PC",
  },
  en: {
    before: "Before: OBS sends straight to one platform",
    after: "After: OBS sends to Corneta, and Corneta sends to all of them",
    inside: "inside your PC",
  },
  es: {
    before: "Antes: OBS manda directo a una plataforma",
    after: "Después: OBS le manda a Corneta, y ella les manda a todas",
    inside: "dentro de tu PC",
  },
};

const ALL = ["twitch", "youtube", "kick"] as const;

function Everyone({ ids = ALL }: { ids?: readonly (typeof ALL)[number][] }) {
  return (
    <div className="d-path__out">
      {ids.map((id) => (
        <span key={id}>
          <Lane id={id} />
          <Platform id={id} />
        </span>
      ))}
    </div>
  );
}

const TWO: Copy<string> = {
  "pt-BR": "Uma live, dois canais ao mesmo tempo",
  en: "One stream, two channels at the same time",
  es: "Un stream, dos canales a la vez",
};

/** The path with only Twitch and YouTube at the end. */
export function TwoChannels({ locale }: DrawingProps) {
  return (
    <div className="d-path">
      <Title>{TWO[locale]}</Title>
      <div className="d-path__row is-after">
        <div className="d-path__pc">
          <small>{COPY[locale].inside}</small>
          <b className="d-program">OBS</b>
          <Lane />
          <b className="d-program is-corneta">Corneta</b>
        </div>
        <Everyone ids={["twitch", "youtube"]} />
      </div>
    </div>
  );
}

const ANY: Copy<{ title: string; other: string }> = {
  "pt-BR": {
    title: "Um programa só, qualquer um deles, manda pra Corneta",
    other: "outro",
  },
  en: {
    title: "Just one app, whichever you use, sends to Corneta",
    other: "another",
  },
  es: {
    title: "Un solo programa, el que uses, le manda a Corneta",
    other: "otro",
  },
};

/** The same path from any other streaming program. */
export function AppPath({ locale }: DrawingProps) {
  const t = ANY[locale];
  return (
    <div className="d-path">
      <section>
        <Title>{t.title}</Title>
        <div className="d-path__row is-after">
          <div className="d-path__pc">
            <small>{COPY[locale].inside}</small>
            <span className="d-path__apps">
              {["Streamlabs", "XSplit", "vMix", t.other].map((name) => (
                <b key={name} className="d-program">
                  {name}
                </b>
              ))}
            </span>
            <Lane />
            <b className="d-program is-corneta">Corneta</b>
          </div>
          <Everyone />
        </div>
      </section>
    </div>
  );
}

export function ObsPath({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-path">
      <section>
        <Title>{t.before}</Title>
        <div className="d-path__row">
          <b className="d-program">OBS</b>
          <Lane id="twitch" />
          <Platform id="twitch" />
        </div>
      </section>
      <section>
        <Title>{t.after}</Title>
        <div className="d-path__row is-after">
          <div className="d-path__pc">
            <small>{t.inside}</small>
            <b className="d-program">OBS</b>
            <Lane />
            <b className="d-program is-corneta">Corneta</b>
          </div>
          <Everyone />
        </div>
      </section>
    </div>
  );
}
