import {
  BadgeCheck,
  CornerDownRight,
  Download,
  FileCog,
  Folder,
  LockKeyhole,
  MapPin,
  Monitor,
  MonitorCheck,
  Package,
  Radio,
} from "lucide-react";
import type { ReactNode } from "react";
import { PLATFORM_LOGOS } from "@/app/_components/platform-logos";
import { colorsOf, SCENE, Title, type Copy, type DrawingProps } from "./parts";
import { CAMERA, GAME, only } from "./vertical-crop";

export interface Told {
  title: string;
  steps: readonly [what: string, why: string][];
}

/** Three pictures in a row, from left to right, each with what happens in it. */
export const Steps = ({
  title,
  steps,
  pictures,
}: Told & { pictures: readonly ReactNode[] }) => (
  <div className="d-captures d-steps">
    <Title>{title}</Title>
    <div>
      {steps.map(([what, why], i) => (
        <figure key={what}>
          <div className="d-steps__scene" aria-hidden="true">
            {pictures[i]}
          </div>
          <figcaption>
            <b>{what}</b> {why}
          </figcaption>
        </figure>
      ))}
    </div>
  </div>
);

const YOUTUBE: Copy<Told & { go: string; live: string; over: string }> = {
  "pt-BR": {
    title: "Você não abre o YouTube Studio em nenhum momento",
    steps: [
      ["Você entra no ar.", "Um botão só, pra todas as plataformas."],
      [
        "A live aparece no YouTube.",
        "Com o seu título, a sua capa e quem pode ver.",
      ],
      [
        "Você corta a live.",
        "A do YouTube encerra junto, e o vídeo fica no canal.",
      ],
    ],
    go: "BORA AO VIVO",
    live: "AO VIVO",
    over: "ENCERRADA",
  },
  en: {
    title: "You never open YouTube Studio",
    steps: [
      ["You go live.", "A single button, for every platform."],
      [
        "The stream shows up on YouTube.",
        "With your title, your cover and who can watch.",
      ],
      [
        "You cut the stream.",
        "The YouTube one ends too, and the video stays on the channel.",
      ],
    ],
    go: "GO LIVE",
    live: "LIVE",
    over: "ENDED",
  },
  es: {
    title: "No abres YouTube Studio en ningún momento",
    steps: [
      ["Sales en vivo.", "Un solo botón, para todas las plataformas."],
      [
        "El stream aparece en YouTube.",
        "Con tu título, tu miniatura y quién puede verlo.",
      ],
      [
        "Cortas el stream.",
        "El de YouTube termina también, y el video queda en el canal.",
      ],
    ],
    go: "¡VAMOS EN VIVO!",
    live: "EN VIVO",
    over: "TERMINADO",
  },
};

export function YoutubeDoesIt({ locale }: DrawingProps) {
  const t = YOUTUBE[locale];
  const card = (state: string, over = false) => (
    <span className={over ? "d-steps__card is-over" : "d-steps__card"}>
      <span style={{ backgroundImage: `url(${SCENE})` }}>
        <b>{state}</b>
      </span>
      <i />
      <i />
    </span>
  );
  return (
    <Steps
      {...t}
      pictures={[
        <span key="go" className="d-steps__button">
          <Radio /> {t.go}
        </span>,
        card(t.live),
        card(t.over, true),
      ]}
    />
  );
}

const SIGN_IN: Copy<Told & { button: string }> = {
  "pt-BR": {
    title: "A sua senha não passa pela Corneta",
    steps: [
      ["Você aperta o botão.", "A Corneta abre o seu navegador."],
      ["Confirma na página da Twitch.", "A senha fica só ali, no site dela."],
      ["A Corneta recebe uma permissão.", "Você pode cancelar quando quiser."],
    ],
    button: "Entrar com a Twitch",
  },
  en: {
    title: "Your password doesn't go through Corneta",
    steps: [
      ["You press the button.", "Corneta opens your browser."],
      [
        "You confirm on Twitch's page.",
        "The password stays there, on its site.",
      ],
      ["Corneta gets a permission.", "You can cancel it whenever you want."],
    ],
    button: "Sign in with Twitch",
  },
  es: {
    title: "Tu contraseña no pasa por Corneta",
    steps: [
      ["Pulsas el botón.", "Corneta abre tu navegador."],
      [
        "Confirmas en la página de Twitch.",
        "La contraseña se queda ahí, en su sitio.",
      ],
      ["Corneta recibe un permiso.", "Puedes cancelarlo cuando quieras."],
    ],
    button: "Entrar con Twitch",
  },
};

export function LoginPath({ locale }: DrawingProps) {
  const t = SIGN_IN[locale];
  return (
    <Steps
      {...t}
      pictures={[
        <span
          key="button"
          className="d-steps__button is-platform"
          style={colorsOf("twitch")}
        >
          <svg viewBox="0 0 24 24">
            <path d={PLATFORM_LOGOS.twitch} />
          </svg>
          {t.button}
        </span>,
        <span key="site" className="d-steps__site">
          <b>
            <LockKeyhole /> twitch.tv
          </b>
          <i>••••••••</i>
        </span>,
        <span key="permission" className="d-steps__got">
          <b className="d-program is-corneta">Corneta</b>
          <BadgeCheck />
        </span>,
      ]}
    />
  );
}

const MOVE: Copy<Told> = {
  "pt-BR": {
    title: "Os ajustes viajam num arquivo",
    steps: [
      ["No PC antigo, exporte.", "A Corneta salva tudo o que você ajustou."],
      ["Leve o arquivo.", "Num pendrive ou na nuvem. Ele não tem senhas."],
      ["No PC novo, importe.", "Depois, é só entrar nas contas de novo."],
    ],
  },
  en: {
    title: "Your settings travel in a file",
    steps: [
      ["On the old PC, export.", "Corneta saves everything you set up."],
      [
        "Take the file with you.",
        "On a flash drive or in the cloud. It has no passwords.",
      ],
      [
        "On the new PC, import.",
        "Then you just sign in to your accounts again.",
      ],
    ],
  },
  es: {
    title: "Tus ajustes viajan en un archivo",
    steps: [
      ["En el PC viejo, exporta.", "Corneta guarda todo lo que ajustaste."],
      [
        "Lleva el archivo.",
        "En una memoria USB o en la nube. No tiene contraseñas.",
      ],
      [
        "En el PC nuevo, importa.",
        "Después solo entras en tus cuentas de nuevo.",
      ],
    ],
  },
};

export const PcToPc = ({ locale }: DrawingProps) => (
  <Steps
    {...MOVE[locale]}
    pictures={[
      <Monitor key="old" className="d-steps__icon" />,
      <FileCog key="file" className="d-steps__icon is-file" />,
      <MonitorCheck key="new" className="d-steps__icon" />,
    ]}
  />
);

const TO_CLIP: Copy<Told & { recording: string; mark: string }> = {
  "pt-BR": {
    title: "Da live ao corte pronto",
    steps: [
      ["Você grava a live.", "O vídeo do OBS fica guardado no seu PC."],
      ["Marca o que foi bom.", "Um toque na hora, ou depois, revendo a live."],
      ["Salva o corte.", "Deitado ou em pé, pronto pra postar."],
    ],
    recording: "GRAVANDO",
    mark: "Marcar momento",
  },
  en: {
    title: "From the stream to a finished clip",
    steps: [
      ["You record the stream.", "The OBS video is kept on your PC."],
      [
        "You mark the good parts.",
        "One tap as it happens, or later, watching it again.",
      ],
      ["You save the clip.", "Wide or vertical, ready to post."],
    ],
    recording: "RECORDING",
    mark: "Mark moment",
  },
  es: {
    title: "Del stream al clip listo",
    steps: [
      ["Grabas el stream.", "El video de OBS queda guardado en tu PC."],
      [
        "Marcas lo que estuvo bueno.",
        "Un toque en el momento, o después, al volver a verlo.",
      ],
      ["Guardas el clip.", "Horizontal o vertical, listo para publicar."],
    ],
    recording: "GRABANDO",
    mark: "Marcar momento",
  },
};

export function LiveToClip({ locale }: DrawingProps) {
  const t = TO_CLIP[locale];
  return (
    <Steps
      {...t}
      pictures={[
        <span key="recording" className="d-steps__card">
          <span style={{ backgroundImage: `url(${SCENE})` }}>
            <b>{t.recording}</b>
          </span>
        </span>,
        <span key="mark" className="d-steps__button">
          <MapPin /> {t.mark}
        </span>,
        <span key="clip" className="d-steps__cuts">
          <span style={{ backgroundImage: `url(${SCENE})` }} />
          <span>
            <span style={only(CAMERA)} />
            <span style={only(GAME)} />
          </span>
        </span>,
      ]}
    />
  );
}

const INSTALL: Copy<Told & { folder: string }> = {
  "pt-BR": {
    title: "O que fazer em cada sistema",
    steps: [
      [
        "Windows.",
        "Abra a página da Corneta na Microsoft Store e aperte o botão de instalar.",
      ],
      [
        "Mac.",
        "Abra o arquivo baixado e arraste a Corneta pra pasta Aplicativos.",
      ],
      [
        "Linux.",
        "O .deb é instalado pelo sistema. O AppImage abre direto, sem instalar.",
      ],
    ],
    folder: "Aplicativos",
  },
  en: {
    title: "What to do on each system",
    steps: [
      [
        "Windows.",
        "Open Corneta's page in Microsoft Store and press the install button.",
      ],
      [
        "Mac.",
        "Open the downloaded file and drag Corneta to the Applications folder.",
      ],
      [
        "Linux.",
        "The system installs the .deb. The AppImage opens right away, with nothing to install.",
      ],
    ],
    folder: "Applications",
  },
  es: {
    title: "Qué hacer en cada sistema",
    steps: [
      [
        "Windows.",
        "Abre la página de Corneta en Microsoft Store y pulsa el botón de instalar.",
      ],
      [
        "Mac.",
        "Abre el archivo descargado y arrastra Corneta a la carpeta Aplicaciones.",
      ],
      [
        "Linux.",
        "El .deb lo instala el sistema. El AppImage se abre directo, sin instalar.",
      ],
    ],
    folder: "Aplicaciones",
  },
};

export function InstallBySystem({ locale }: DrawingProps) {
  const t = INSTALL[locale];
  return (
    <Steps
      {...t}
      pictures={[
        <span key="store" className="d-steps__site is-store">
          <b>Microsoft Store</b>
          <span>
            <b className="d-program is-corneta">Corneta</b>
            <Download />
          </span>
        </span>,
        <span key="drag" className="d-steps__drag">
          <b className="d-program is-corneta">Corneta</b>
          <CornerDownRight />
          <span>
            <Folder />
            {t.folder}
          </span>
        </span>,
        <span key="files" className="d-steps__files">
          <span>
            <Package />
            .deb
          </span>
          <span>
            <Package />
            AppImage
          </span>
        </span>,
      ]}
    />
  );
}
