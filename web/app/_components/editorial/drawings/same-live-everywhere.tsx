import {
  Lane,
  Platform,
  SCENE,
  Title,
  type Copy,
  type DrawingProps,
} from "./parts";

const COPY: Copy<{ once: string; anywhere: string }> = {
  "pt-BR": {
    once: "Você joga uma vez",
    anywhere: "Cada pessoa assiste onde prefere",
  },
  en: {
    once: "You play once",
    anywhere: "People watch wherever they prefer",
  },
  es: {
    once: "Juegas una sola vez",
    anywhere: "Cada persona mira donde prefiere",
  },
};

const picture = { backgroundImage: `url(${SCENE})` };

/** What multistreaming is, before a word about how it is done. */
export function SameLiveEverywhere({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-everywhere">
      <div>
        <Title>{t.once}</Title>
        <span className="d-everywhere__yours" style={picture} />
      </div>
      <div>
        <Title>{t.anywhere}</Title>
        {(["twitch", "youtube", "kick"] as const).map((id) => (
          <div key={id} className="d-everywhere__place">
            <Lane id={id} />
            <span className="d-everywhere__theirs" style={picture} />
            <Platform id={id} />
          </div>
        ))}
      </div>
    </div>
  );
}
