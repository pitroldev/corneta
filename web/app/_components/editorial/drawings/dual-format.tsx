import { SCENE, Title, type Copy, type DrawingProps } from "./parts";
import { CAMERA, GAME, only } from "./vertical-crop";

const COPY: Copy<{
  title: string;
  phones: readonly [
    strip: readonly [string, string],
    upright: readonly [string, string],
    sideways: readonly [string, string],
  ];
}> = {
  "pt-BR": {
    title: "Como a live aparece no celular",
    phones: [
      ["Em pé, sem a versão em pé.", "A live vira uma faixa estreita."],
      ["Em pé, com ela.", "A live enche a tela."],
      ["Deitado.", "Aparece a cena inteira, como no computador."],
    ],
  },
  en: {
    title: "How your stream looks on a phone",
    phones: [
      [
        "Upright, without the vertical version.",
        "The stream becomes a narrow strip.",
      ],
      ["Upright, with it.", "The stream fills the screen."],
      ["Sideways.", "The whole scene shows, like on a computer."],
    ],
  },
  es: {
    title: "Cómo se ve el stream en el teléfono",
    phones: [
      [
        "En vertical, sin la versión vertical.",
        "El stream queda en una franja angosta.",
      ],
      ["En vertical, con ella.", "El stream llena la pantalla."],
      ["En horizontal.", "Se ve la escena completa, como en el PC."],
    ],
  },
};

export function DualFormat({ locale }: DrawingProps) {
  const t = COPY[locale];
  const [strip, upright, sideways] = t.phones;
  const wide = { backgroundImage: `url(${SCENE})` };
  return (
    <div className="d-holds">
      <Title>{t.title}</Title>
      <div>
        <figure>
          <div className="d-holds__phone is-strip" aria-hidden="true">
            <span style={wide} />
          </div>
          <figcaption>
            <b>{strip[0]}</b> {strip[1]}
          </figcaption>
        </figure>
        <figure>
          <div className="d-holds__phone" aria-hidden="true">
            <span style={only(CAMERA)} />
            <span style={only(GAME)} />
          </div>
          <figcaption>
            <b>{upright[0]}</b> {upright[1]}
          </figcaption>
        </figure>
        <figure>
          <div className="d-holds__phone is-sideways" aria-hidden="true">
            <span style={wide} />
          </div>
          <figcaption>
            <b>{sideways[0]}</b> {sideways[1]}
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
