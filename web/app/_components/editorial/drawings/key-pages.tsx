import type { ReactNode } from "react";
import { cn } from "../../ui";
import { Address, Title, type Copy, type DrawingProps } from "./parts";

interface Page {
  /** The menu that leads to the page, with its number. */
  menu: readonly string[];
  fields: readonly {
    n?: number;
    label: string;
    value: ReactNode;
  }[];
  button?: { n: number; label: string };
  notes: readonly string[];
}

/** The page of a platform where the key is, made simple: what to click is numbered. */
function KeyPage({ address, page }: { address: string; page: Page }) {
  return (
    <>
      <div className="d-page">
        <p className="d-page__bar">
          <span aria-hidden="true" />
          <b>
            <Address>{address}</Address>
          </b>
        </p>
        {page.menu.length > 0 && (
          <p className="d-page__menu">
            <i className="d-number">1</i>
            {page.menu.map((step) => (
              <b key={step}>{step}</b>
            ))}
          </p>
        )}
        <dl>
          {page.fields.map(({ n, label, value }) => (
            <div key={label} className={cn(Boolean(n) && "is-marked")}>
              <dt>
                {n ? <i className="d-number">{n}</i> : null}
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {page.button && (
          <p className="d-page__button">
            <i className="d-number">{page.button.n}</i>
            <b>{page.button.label}</b>
          </p>
        )}
      </div>
      <ol className="d-window__notes">
        {page.notes.map((note, i) => (
          <li key={note}>
            <i className="d-number">{i + 1}</i>
            <span>{note}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

const HIDDEN = "••••••••••••";

const COPY_BUTTON: Copy<string> = {
  "pt-BR": "Copiar",
  en: "Copy",
  es: "Copiar",
};

/** A hidden key with the button that copies it, which is how nobody has to see the key. */
const KeyToCopy = ({ locale }: DrawingProps) => (
  <span className="d-page__copy">
    <code>{HIDDEN}</code>
    <b>{COPY_BUTTON[locale]}</b>
  </span>
);

const TWITCH: Copy<{
  menu: readonly string[];
  key: string;
  notes: readonly string[];
}> = {
  "pt-BR": {
    menu: ["Configurações", "Transmissão"],
    key: "Chave de transmissão",
    notes: [
      "No Painel de controle do criador, abra Configurações e depois Transmissão.",
      "Copie a chave sem mostrar na tela e cole na Corneta.",
    ],
  },
  en: {
    menu: ["Settings", "Stream"],
    key: "Stream key",
    notes: [
      "In the Creator Dashboard, open Settings and then Stream.",
      "Copy the key without showing it on screen, and paste it into Corneta.",
    ],
  },
  es: {
    menu: ["Configuración", "Stream"],
    key: "Clave de stream",
    notes: [
      "En el Panel de control del creador, abre Configuración y después Stream.",
      "Copia la clave sin mostrarla en pantalla y pégala en Corneta.",
    ],
  },
};

export function TwitchKeyPage({ locale }: DrawingProps) {
  const t = TWITCH[locale];
  return (
    <KeyPage
      address="dashboard.twitch.tv/settings/stream"
      page={{
        menu: t.menu,
        fields: [{ n: 2, label: t.key, value: <KeyToCopy locale={locale} /> }],
        notes: t.notes,
      }}
    />
  );
}

const YOUTUBE: Copy<{
  menu: readonly string[];
  key: string;
  url: string;
  notes: readonly string[];
}> = {
  "pt-BR": {
    menu: ["Criar", "Transmitir ao vivo", "Transmissão"],
    key: "Chave da transmissão",
    url: "URL da transmissão",
    notes: [
      "No YouTube Studio, clique em Criar, em Transmitir ao vivo e na guia Transmissão.",
      "Copie a chave e cole na Corneta.",
      "Este endereço a Corneta já tem. Não precisa copiar.",
    ],
  },
  en: {
    menu: ["Create", "Go live", "Stream"],
    key: "Stream key",
    url: "Stream URL",
    notes: [
      "In YouTube Studio, click Create, then Go live, then the Stream tab.",
      "Copy the key and paste it into Corneta.",
      "Corneta already has this address. No need to copy it.",
    ],
  },
  es: {
    menu: ["Crear", "Transmitir en vivo", "Transmitir"],
    key: "Clave de transmisión",
    url: "URL de la transmisión",
    notes: [
      "En YouTube Studio, haz clic en Crear, en Transmitir en vivo y en la pestaña Transmitir.",
      "Copia la clave y pégala en Corneta.",
      "Corneta ya tiene esta dirección. No hace falta copiarla.",
    ],
  },
};

export function YoutubeKeyPage({ locale }: DrawingProps) {
  const t = YOUTUBE[locale];
  return (
    <KeyPage
      address="studio.youtube.com"
      page={{
        menu: t.menu,
        fields: [
          { n: 2, label: t.key, value: <KeyToCopy locale={locale} /> },
          {
            n: 3,
            label: t.url,
            value: (
              <code>
                <Address>rtmp://a.rtmp.youtube.com/live2</Address>
              </code>
            ),
          },
        ],
        notes: t.notes,
      }}
    />
  );
}

const KICK: Copy<readonly string[]> = {
  "pt-BR": [
    "No painel da Kick, abra Channel e depois Stream URL and Key.",
    "O endereço pra onde o vídeo vai.",
    "A chave: a senha do seu canal. Não mostre pra ninguém.",
  ],
  en: [
    "In the Kick dashboard, open Channel and then Stream URL and Key.",
    "The address the video goes to.",
    "The key: your channel's password. Don't show it to anyone.",
  ],
  es: [
    "En el panel de Kick, abre Channel y después Stream URL and Key.",
    "La dirección a la que va el video.",
    "La clave: la contraseña de tu canal. No se la muestres a nadie.",
  ],
};

/** Kick's help center names the menus in English only. */
export function KickKeyPage({ locale }: DrawingProps) {
  return (
    <KeyPage
      address="kick.com/dashboard/settings/stream"
      page={{
        menu: ["Channel", "Stream URL and Key"],
        fields: [
          {
            n: 2,
            label: "Stream URL",
            value: (
              <code>
                <Address>rtmps://…live-video.net/app</Address>
              </code>
            ),
          },
          { n: 3, label: "Stream Key", value: <code>{HIDDEN}</code> },
        ],
        notes: KICK[locale],
      }}
    />
  );
}

const FACEBOOK: Copy<{
  menu: readonly string[];
  keep: string;
  url: string;
  key: string;
  live: string;
  notes: readonly string[];
}> = {
  "pt-BR": {
    menu: ["Fazer live", "Software de streaming"],
    keep: "Chave de stream persistente",
    url: "URL do servidor",
    key: "Chave de stream",
    live: "Iniciar live agora",
    notes: [
      "Escolha onde postar, clique em Fazer live e depois em Software de streaming.",
      "Fica em Configurações avançadas. Ligada, a mesma chave serve nas próximas lives.",
      "Copie a chave e cole na Corneta. O endereço do servidor ela já tem.",
      "Quando a imagem chegar, clique em Iniciar live agora. Sem esse clique, ninguém vê a live.",
    ],
  },
  en: {
    menu: ["Go live", "Streaming software"],
    keep: "Persistent stream key",
    url: "Server URL",
    key: "Stream key",
    live: "Go live now",
    notes: [
      "Choose where to post, click Go live and then Streaming software.",
      "It's under Advanced Settings. Turned on, the same key works for your next streams.",
      "Copy the key and paste it into Corneta. It already has the server address.",
      "When the picture arrives, click Go live now. Without that click, nobody sees the stream.",
    ],
  },
  es: {
    menu: ["Transmitir", "Software de streaming"],
    keep: "Clave de stream permanente",
    url: "URL del servidor",
    key: "Clave de stream",
    live: "Transmitir ahora",
    notes: [
      "Elige dónde publicar, haz clic en Transmitir y después en Software de streaming.",
      "Está en Configuración avanzada. Activada, la misma clave sirve para los próximos streams.",
      "Copia la clave y pégala en Corneta. La dirección del servidor ya la tiene.",
      "Cuando llegue la imagen, haz clic en Transmitir ahora. Sin ese clic, nadie ve el stream.",
    ],
  },
};

export function FacebookKeyPage({ locale }: DrawingProps) {
  const t = FACEBOOK[locale];
  return (
    <KeyPage
      address="facebook.com/live/create"
      page={{
        menu: t.menu,
        fields: [
          {
            n: 2,
            label: t.keep,
            value: <span className="d-page__switch" aria-hidden="true" />,
          },
          { label: t.url, value: <code>rtmps://…</code> },
          { n: 3, label: t.key, value: <KeyToCopy locale={locale} /> },
        ],
        button: { n: 4, label: t.live },
        notes: t.notes,
      }}
    />
  );
}

const INSTAGRAM: Copy<{
  menu: readonly string[];
  who: string;
  practice: string;
  everyone: string;
  key: string;
  live: string;
  notes: readonly string[];
}> = {
  "pt-BR": {
    menu: ["Criar", "Vídeo ao vivo"],
    who: "Quem vê",
    practice: "Prática",
    everyone: "Público",
    key: "URL e chave",
    live: "Transmitir ao vivo",
    notes: [
      "No computador, clique em Criar e depois em Vídeo ao vivo.",
      "Dê um título e escolha Público. Em Prática, ninguém vê.",
      "Copie a URL e a chave e cole na Corneta.",
      "Quando a imagem chegar, clique em Transmitir ao vivo. Sem esse clique, ninguém vê a live.",
    ],
  },
  en: {
    menu: ["Create", "Live video"],
    who: "Who sees it",
    practice: "Practice",
    everyone: "Public",
    key: "URL and key",
    live: "Go live",
    notes: [
      "On a computer, click Create and then Live video.",
      "Add a title and pick Public. In Practice, nobody sees it.",
      "Copy the URL and the key and paste them into Corneta.",
      "When the picture arrives, click Go live. Without that click, nobody sees the stream.",
    ],
  },
  es: {
    menu: ["Crear", "Video en vivo"],
    who: "Quién lo ve",
    practice: "Práctica",
    everyone: "Público",
    key: "URL y clave",
    live: "Transmitir",
    notes: [
      "En el PC, haz clic en Crear y después en Video en vivo.",
      "Ponle un título y elige Público. En Práctica, nadie lo ve.",
      "Copia la URL y la clave y pégalas en Corneta.",
      "Cuando llegue la imagen, haz clic en Transmitir. Sin ese clic, nadie ve el stream.",
    ],
  },
};

export function InstagramKeyPage({ locale }: DrawingProps) {
  const t = INSTAGRAM[locale];
  return (
    <KeyPage
      address="instagram.com"
      page={{
        menu: t.menu,
        fields: [
          {
            n: 2,
            label: t.who,
            value: (
              <span className="d-page__pick">
                <span>{t.practice}</span>
                <b>{t.everyone}</b>
              </span>
            ),
          },
          {
            n: 3,
            label: t.key,
            value: (
              <>
                <code>rtmps://…</code>
                <code>{HIDDEN}</code>
              </>
            ),
          },
        ],
        button: { n: 4, label: t.live },
        notes: t.notes,
      }}
    />
  );
}

const TIKTOK: Copy<readonly string[]> = {
  "pt-BR": [
    "Server URL é o endereço do servidor. Cole em Endereço do servidor, na Corneta.",
    "Stream Key é a chave. Copie as duas de novo antes de cada live, porque podem mudar.",
  ],
  en: [
    "Server URL is the server address. Paste it into Server address, in Corneta.",
    "Stream Key is the key. Copy both again before each stream, because they can change.",
  ],
  es: [
    "Server URL es la dirección del servidor. Pégala en Dirección del servidor, en Corneta.",
    "Stream Key es la clave. Copia las dos otra vez antes de cada stream, porque pueden cambiar.",
  ],
};

/** TikTok's guide names the two fields in English. */
export function TiktokKeyPage({ locale }: DrawingProps) {
  return (
    <KeyPage
      address="livecenter.tiktok.com"
      page={{
        menu: [],
        fields: [
          {
            n: 1,
            label: "Server URL",
            value: <code>rtmp://…</code>,
          },
          { n: 2, label: "Stream Key", value: <code>{HIDDEN}</code> },
        ],
        notes: TIKTOK[locale],
      }}
    />
  );
}

const PARTNER: Copy<{
  title: string;
  chat: string;
  notes: readonly string[];
}> = {
  "pt-BR": {
    title: "Só pra parceiro da Kick que também está na Twitch ou no YouTube",
    chat: "Ou, no chat do seu canal",
    notes: [
      "Este botão só aparece com a live no ar. Ligue assim que começar.",
      "Escrever isto faz a mesma coisa, sem abrir o painel.",
    ],
  },
  en: {
    title: "Only for Kick partners who are also on Twitch or YouTube",
    chat: "Or, in your channel's chat",
    notes: [
      "The toggle only shows while you're live. Turn it on as soon as you start.",
      "Typing this does the same thing, without opening the dashboard.",
    ],
  },
  es: {
    title: "Solo para partners de Kick que también están en Twitch o YouTube",
    chat: "O, en el chat de tu canal",
    notes: [
      "El interruptor solo aparece con el stream al aire. Actívalo apenas empieces.",
      "Escribir esto hace lo mismo, sin abrir el panel.",
    ],
  },
};

export function KickMultistreaming({ locale }: DrawingProps) {
  const t = PARTNER[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <KeyPage
        address="kick.com/dashboard"
        page={{
          menu: [],
          fields: [
            {
              n: 1,
              label: "Multistreaming",
              value: <span className="d-page__switch" aria-hidden="true" />,
            },
            { n: 2, label: t.chat, value: <code>/multi on</code> },
          ],
          notes: t.notes,
        }}
      />
    </>
  );
}
