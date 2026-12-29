import { Fragment } from "react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

interface Questions {
  title: string;
  yes: string;
  no: string;
  /** Each one is a yes-or-no question and where a "yes" leads. */
  asks: readonly [question: string, answer: string, why: string][];
  /** Where a "no" to all of them leads. */
  last: readonly [answer: string, why: string];
}

const YES_NO = {
  "pt-BR": { yes: "sim", no: "não" },
  en: { yes: "yes", no: "no" },
  es: { yes: "sí", no: "no" },
} as const;

function Decision({ title, yes, no, asks, last }: Questions) {
  const answer = (name: string, why: string, end = false) => (
    <div className={cn("d-decide__answer", end && "is-last")}>
      <b>{name}</b>
      <span>{why}</span>
    </div>
  );
  return (
    <div className="d-decide">
      <Title>{title}</Title>
      <div>
        {asks.map(([question, name, why]) => (
          <Fragment key={question}>
            <p>{question}</p>
            <i className="is-yes">{yes}</i>
            {answer(name, why)}
            <i className="is-no">{no}</i>
          </Fragment>
        ))}
        {answer(...last, true)}
      </div>
    </div>
  );
}

const LOCAL_OR_CLOUD: Copy<Omit<Questions, "yes" | "no">> = {
  "pt-BR": {
    title: "Qual é o seu caso?",
    asks: [
      [
        "A sua subida aguenta um vídeo pra cada plataforma, com folga?",
        "No seu PC",
        "Grátis com a Corneta, e as chaves ficam com você.",
      ],
      [
        "Dá pra baixar o bitrate ou ficar com uma plataforma a menos?",
        "No seu PC",
        "Um vídeo a menos já muda a conta.",
      ],
    ],
    last: [
      "Na nuvem",
      "Sai um vídeo só da sua casa, e o serviço copia pras outras.",
    ],
  },
  en: {
    title: "Which one is you?",
    asks: [
      [
        "Can your upload carry one video per platform, with room to spare?",
        "On your PC",
        "Free with Corneta, and the keys stay with you.",
      ],
      [
        "Can you lower the bitrate or drop one platform?",
        "On your PC",
        "One video less already changes the math.",
      ],
    ],
    last: [
      "In the cloud",
      "Only one video leaves your place, and the service copies it to the others.",
    ],
  },
  es: {
    title: "¿Cuál es tu caso?",
    asks: [
      [
        "¿Tu subida aguanta un video por plataforma, con margen?",
        "En tu PC",
        "Gratis con Corneta, y las claves se quedan contigo.",
      ],
      [
        "¿Puedes bajar el bitrate o quedarte con una plataforma menos?",
        "En tu PC",
        "Un video menos ya cambia la cuenta.",
      ],
    ],
    last: [
      "En la nube",
      "Sale un solo video de tu casa, y el servicio lo copia a las demás.",
    ],
  },
};

export const LocalOrCloud = ({ locale }: DrawingProps) => (
  <Decision {...YES_NO[locale]} {...LOCAL_OR_CLOUD[locale]} />
);

const BLACK_WHERE: Copy<Omit<Questions, "yes" | "no">> = {
  "pt-BR": {
    title: "Onde a imagem some?",
    asks: [
      [
        "A prévia do OBS também está preta?",
        "É a captura",
        "O OBS não está enxergando o jogo. Troque o tipo de captura.",
      ],
      [
        "Só uma pessoa vê tudo preto?",
        "É do lado dela",
        "Peça pra recarregar a página ou trocar a qualidade do player.",
      ],
    ],
    last: [
      "É o envio",
      "Interrompa a transmissão no OBS e comece de novo, com o codificador em H.264.",
    ],
  },
  en: {
    title: "Where does the picture go missing?",
    asks: [
      [
        "Is the OBS preview black too?",
        "It's the capture",
        "OBS can't see the game. Change the type of capture.",
      ],
      [
        "Does only one person see black?",
        "It's on their side",
        "Ask them to reload the page or change the player's quality.",
      ],
    ],
    last: [
      "It's the sending",
      "Stop streaming in OBS and start again, with the encoder on H.264.",
    ],
  },
  es: {
    title: "¿Dónde desaparece la imagen?",
    asks: [
      [
        "¿La vista previa de OBS también está negra?",
        "Es la captura",
        "OBS no está viendo el juego. Cambia el tipo de captura.",
      ],
      [
        "¿Solo una persona ve todo negro?",
        "Es del lado de esa persona",
        "Pídele que recargue la página o cambie la calidad del reproductor.",
      ],
    ],
    last: [
      "Es el envío",
      "Detén la transmisión en OBS y empieza de nuevo, con el codificador en H.264.",
    ],
  },
};

export const BlackWhere = ({ locale }: DrawingProps) => (
  <Decision {...YES_NO[locale]} {...BLACK_WHERE[locale]} />
);

const WHICH_TOOL: Copy<Omit<Questions, "yes" | "no">> = {
  "pt-BR": {
    title: "Qual combina com você?",
    asks: [
      [
        "Falta internet pra mandar um vídeo por plataforma?",
        "Restream",
        "Sai um vídeo só da sua casa. Grátis em 2 canais, com a marca dele.",
      ],
      [
        "Quer uma cena montada só pra live em pé?",
        "Aitum Vertical",
        "Cria uma segunda tela dentro do OBS, no formato do celular.",
      ],
      [
        "Quer fazer tudo sem sair do OBS?",
        "Um plugin do OBS",
        "Aitum Multistream ou Multiple RTMP. Os dois são grátis.",
      ],
    ],
    last: [
      "Corneta",
      "Um app grátis ao lado do OBS, com tela de pausa, chats juntos e relatório.",
    ],
  },
  en: {
    title: "Which one suits you?",
    asks: [
      [
        "Is your internet too slow for one video per platform?",
        "Restream",
        "Only one video leaves your place. Free on 2 channels, with its branding.",
      ],
      [
        "Want a scene built just for the vertical stream?",
        "Aitum Vertical",
        "It makes a second screen inside OBS, in the shape of a phone.",
      ],
      [
        "Want to do it all without leaving OBS?",
        "An OBS plugin",
        "Aitum Multistream or Multiple RTMP. Both are free.",
      ],
    ],
    last: [
      "Corneta",
      "A free app next to OBS, with a break screen, the chats together and a report.",
    ],
  },
  es: {
    title: "¿Cuál va contigo?",
    asks: [
      [
        "¿Te falta internet para enviar un video por plataforma?",
        "Restream",
        "Sale un solo video de tu casa. Gratis en 2 canales, con su marca.",
      ],
      [
        "¿Quieres una escena armada solo para el stream vertical?",
        "Aitum Vertical",
        "Crea una segunda pantalla dentro de OBS, con la forma del teléfono.",
      ],
      [
        "¿Quieres hacerlo todo sin salir de OBS?",
        "Un plugin de OBS",
        "Aitum Multistream o Multiple RTMP. Los dos son gratis.",
      ],
    ],
    last: [
      "Corneta",
      "Una app gratis al lado de OBS, con pantalla de pausa, chats juntos e informe.",
    ],
  },
};

export const WhichTool = ({ locale }: DrawingProps) => (
  <Decision {...YES_NO[locale]} {...WHICH_TOOL[locale]} />
);
