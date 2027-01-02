// Keep the names of the controls aligned with the app's own dictionaries.
import type { Locale } from "../i18n/locale";

interface Trouble {
  title: string;
  body: string;
}

export interface CameraCopy {
  title: string;
  description: string;
  /** The second part is the one that stands out. */
  heading: readonly [string, string];
  start: string;
  asking: string;
  privacy: string;
  unlinked: Trouble;
  /** How to unblock the camera depends on the browser. */
  blocked: { title: string; iphone: string; other: string };
  missing: Trouble;
  busy: Trouble;
  unsupported: Trouble;
  replaced: Trouble;
  retry: string;
  takeOver: string;
  calling: string;
  connected: string;
  going: string;
  live: string;
  lost: Record<
    "computer" | "network" | "obs",
    { title: string; checks: readonly string[] }
  >;
  flip: string;
  light: string;
  zoom: string;
  turn: string;
  dim: string;
  dimmed: string;
  stop: string;
}

const PT: CameraCopy = {
  title: "Câmera do celular",
  description: "Use este celular como câmera do OBS.",
  heading: ["Este celular vira", "uma câmera no OBS"],
  start: "Ligar a câmera",
  asking: "Ligando… Se o navegador perguntar, permita a câmera.",
  privacy: "A imagem vai direto pro seu PC, pelo Wi-Fi de casa.",
  unlinked: {
    title: "Leia o QR da Corneta",
    body: "No PC, abra Configurações → Celular e clique em Mostrar o QR.",
  },
  blocked: {
    title: "A câmera tá bloqueada",
    iphone:
      "Abra o menu da página, na barra do endereço, e permita a câmera nos ajustes do site.",
    other:
      "Toque no ícone ao lado do endereço, abra as permissões e permita a câmera.",
  },
  missing: {
    title: "Não achei uma câmera",
    body: "Este aparelho não mostrou nenhuma câmera pro navegador.",
  },
  busy: {
    title: "Não consegui ligar a câmera",
    body: "Outro app pode estar usando. Feche ele e tente de novo.",
  },
  unsupported: {
    title: "Abra no navegador",
    body: "Este app não libera a câmera. Abra o link no Chrome ou no Safari.",
  },
  replaced: {
    title: "Outro celular virou a câmera",
    body: "Só um de cada vez aparece no OBS.",
  },
  retry: "Tentar de novo",
  takeOver: "Usar este",
  calling: "Procurando o PC…",
  connected: "Conectado. Falta pôr no OBS.",
  going: "Mandando a imagem pro OBS…",
  live: "Imagem no OBS",
  lost: {
    computer: {
      title: "Não achei o PC",
      checks: [
        "O celular tá no mesmo Wi-Fi do PC?",
        "A Corneta tá aberta, com a câmera do celular ligada?",
        "Leia o QR de novo: o endereço do PC pode ter mudado.",
      ],
    },
    network: {
      title: "O navegador bloqueou a rede",
      checks: [
        "Toque no ícone ao lado do endereço, abra as permissões e permita a rede local.",
      ],
    },
    obs: {
      title: "A imagem não chega no OBS",
      checks: ["Um antivírus ou firewall do PC pode estar bloqueando o OBS."],
    },
  },
  flip: "Trocar",
  light: "Luz",
  zoom: "Zoom",
  turn: "Girar",
  dim: "Escurecer",
  dimmed: "A câmera continua ligada. Toque pra clarear.",
  stop: "Desligar a câmera",
};

const EN: CameraCopy = {
  title: "Phone camera",
  description: "Use this phone as a camera in OBS.",
  heading: ["This phone becomes", "a camera in OBS"],
  start: "Turn on the camera",
  asking: "Turning on… If the browser asks, allow the camera.",
  privacy: "The picture goes straight to your PC, over your home Wi-Fi.",
  unlinked: {
    title: "Scan Corneta's QR code",
    body: "On the PC, open Settings → Phone and click Show the QR code.",
  },
  blocked: {
    title: "The camera is blocked",
    iphone:
      "Open the page menu in the address bar and allow the camera in the website settings.",
    other:
      "Tap the icon next to the address, open the permissions and allow the camera.",
  },
  missing: {
    title: "I couldn't find a camera",
    body: "This device didn't show any camera to the browser.",
  },
  busy: {
    title: "I couldn't turn on the camera",
    body: "Another app may be using it. Close it and try again.",
  },
  unsupported: {
    title: "Open it in the browser",
    body: "This app doesn't allow the camera. Open the link in Chrome or Safari.",
  },
  replaced: {
    title: "Another phone is the camera now",
    body: "Only one at a time shows up in OBS.",
  },
  retry: "Try again",
  takeOver: "Use this one",
  calling: "Looking for the PC…",
  connected: "Connected. Now add it to OBS.",
  going: "Sending the picture to OBS…",
  live: "Picture in OBS",
  lost: {
    computer: {
      title: "I couldn't find the PC",
      checks: [
        "Is the phone on the same Wi-Fi as the PC?",
        "Is Corneta open, with the phone camera on?",
        "Scan the QR code again: the PC's address may have changed.",
      ],
    },
    network: {
      title: "The browser blocked the network",
      checks: [
        "Tap the icon next to the address, open the permissions and allow the local network.",
      ],
    },
    obs: {
      title: "The picture isn't reaching OBS",
      checks: ["An antivirus or firewall on the PC may be blocking OBS."],
    },
  },
  flip: "Flip",
  light: "Light",
  zoom: "Zoom",
  turn: "Rotate",
  dim: "Dim",
  dimmed: "The camera is still on. Tap to light up the screen.",
  stop: "Turn off the camera",
};

const ES: CameraCopy = {
  title: "Cámara del teléfono",
  description: "Usa este teléfono como cámara en OBS.",
  heading: ["Este teléfono se vuelve", "una cámara en OBS"],
  start: "Encender la cámara",
  asking: "Encendiendo… Si el navegador pregunta, permite la cámara.",
  privacy: "La imagen va directo a tu PC, por el Wi-Fi de tu casa.",
  unlinked: {
    title: "Lee el QR de Corneta",
    body: "En tu PC, abre Ajustes → Teléfono y haz clic en Mostrar el QR.",
  },
  blocked: {
    title: "La cámara está bloqueada",
    iphone:
      "Abre el menú de la página, en la barra de direcciones, y permite la cámara en la configuración del sitio web.",
    other:
      "Toca el icono junto a la dirección, abre los permisos y permite la cámara.",
  },
  missing: {
    title: "No encontré una cámara",
    body: "Este dispositivo no le mostró ninguna cámara al navegador.",
  },
  busy: {
    title: "No pude encender la cámara",
    body: "Otra app puede estar usándola. Ciérrala e inténtalo de nuevo.",
  },
  unsupported: {
    title: "Ábrelo en el navegador",
    body: "Esta app no permite la cámara. Abre el enlace en Chrome o en Safari.",
  },
  replaced: {
    title: "Otro teléfono es la cámara ahora",
    body: "Solo uno a la vez aparece en OBS.",
  },
  retry: "Intentar de nuevo",
  takeOver: "Usar este",
  calling: "Buscando tu PC…",
  connected: "Conectado. Falta ponerlo en OBS.",
  going: "Enviando la imagen a OBS…",
  live: "Imagen en OBS",
  lost: {
    computer: {
      title: "No encontré tu PC",
      checks: [
        "¿El teléfono está en el mismo Wi-Fi que tu PC?",
        "¿Corneta está abierta, con la cámara del teléfono activada?",
        "Lee el QR de nuevo: la dirección de tu PC puede haber cambiado.",
      ],
    },
    network: {
      title: "El navegador bloqueó la red",
      checks: [
        "Toca el icono junto a la dirección, abre los permisos y permite la red local.",
      ],
    },
    obs: {
      title: "La imagen no llega a OBS",
      checks: ["Un antivirus o firewall de tu PC puede estar bloqueando OBS."],
    },
  },
  flip: "Cambiar",
  light: "Luz",
  zoom: "Zoom",
  turn: "Girar",
  dim: "Oscurecer",
  dimmed: "La cámara sigue encendida. Toca para aclarar la pantalla.",
  stop: "Apagar la cámara",
};

const COPY: Record<Locale, CameraCopy> = { "pt-BR": PT, en: EN, es: ES };

export const cameraCopy = (locale: Locale) => COPY[locale];
