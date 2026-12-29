import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  asks: string;
  gives: string;
  ways: readonly [name: string, asks: string, gives: string][];
}> = {
  "pt-BR": {
    title: "Três caminhos do PC pro TikTok",
    asks: "O que pede",
    gives: "Pra quem serve",
    ways: [
      [
        "LIVE Studio",
        "Na maioria das regiões, conta de 30 dias e 50 seguidores.",
        "Quem faz live só no TikTok. É o programa deles.",
      ],
      [
        "OBS com chave",
        "O TikTok precisa liberar o endereço e a chave pra sua conta.",
        "Quem já tem as cenas prontas no OBS ou transmite em outras plataformas.",
      ],
      [
        "Navegador",
        "O botão de live precisa aparecer no site do TikTok.",
        "Quem só vai conversar com a câmera.",
      ],
    ],
  },
  en: {
    title: "Three ways from your PC to TikTok",
    asks: "What it asks for",
    gives: "Who it's for",
    ways: [
      [
        "LIVE Studio",
        "In most regions, a 30-day-old account and 50 followers.",
        "People who stream only on TikTok. It's their own program.",
      ],
      [
        "OBS with a key",
        "TikTok has to give your account the address and the key.",
        "People with scenes ready in OBS or who also stream elsewhere.",
      ],
      [
        "Browser",
        "The live button has to show up on TikTok's website.",
        "People who just want to talk to the camera.",
      ],
    ],
  },
  es: {
    title: "Tres caminos del PC a TikTok",
    asks: "Qué pide",
    gives: "Para quién sirve",
    ways: [
      [
        "LIVE Studio",
        "En la mayoría de las regiones, cuenta de 30 días y 50 seguidores.",
        "Quien transmite solo en TikTok. Es su propio programa.",
      ],
      [
        "OBS con clave",
        "TikTok tiene que darle a tu cuenta la dirección y la clave.",
        "Quien ya tiene las escenas listas en OBS o transmite en otras plataformas.",
      ],
      [
        "Navegador",
        "El botón de LIVE tiene que aparecer en el sitio de TikTok.",
        "Quien solo va a conversar con la cámara.",
      ],
    ],
  },
};

export function TiktokWays({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-doors">
      <Title>{t.title}</Title>
      <div>
        {t.ways.map(([name, asks, gives]) => (
          <section key={name}>
            <b>{name}</b>
            <p>
              <small>{t.asks}</small> {asks}
            </p>
            <p>
              <small>{t.gives}</small> {gives}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
