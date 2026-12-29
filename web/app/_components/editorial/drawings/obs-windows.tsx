import type { ReactNode } from "react";
import { cn } from "../../ui";
import { Address, type Copy, type DrawingProps } from "./parts";

// The words inside the windows are OBS's own translations (33.0.3), so that they can be found on screen.

function ObsWindow({
  program = "OBS",
  title,
  nav,
  at,
  children,
}: {
  program?: string;
  title: string;
  nav?: readonly string[];
  at?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("d-window", nav && "has-nav")}>
      <p className="d-window__bar">
        <b>{program}</b> {title}
      </p>
      {nav && (
        <ul className="d-window__nav">
          {nav.map((name) => (
            <li key={name} className={cn(name === at && "is-at")}>
              {name}
            </li>
          ))}
        </ul>
      )}
      <dl className="d-window__fields">{children}</dl>
    </div>
  );
}

function Field({
  n,
  label,
  children,
}: {
  n?: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(n !== undefined && "is-marked")}>
      <dt>
        {n !== undefined && <i className="d-number">{n}</i>}
        <span>{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

const SETTINGS: Copy<{
  title: string;
  nav: readonly string[];
  stream: string;
  output: string;
}> = {
  "pt-BR": {
    title: "Configurações",
    nav: ["Geral", "Aparência", "Transmissão", "Saída", "Áudio", "Vídeo"],
    stream: "Transmissão",
    output: "Saída",
  },
  en: {
    title: "Settings",
    nav: ["General", "Appearance", "Stream", "Output", "Audio", "Video"],
    stream: "Stream",
    output: "Output",
  },
  es: {
    title: "Ajustes",
    nav: ["General", "Apariencia", "Emisión", "Salida", "Audio", "Vídeo"],
    stream: "Emisión",
    output: "Salida",
  },
};

const STREAM: Copy<{
  service: string;
  custom: string;
  server: string;
  key: string;
}> = {
  "pt-BR": {
    service: "Serviço",
    custom: "Personalizado...",
    server: "Servidor",
    key: "Chave de transmissão",
  },
  en: {
    service: "Service",
    custom: "Custom...",
    server: "Server",
    key: "Stream Key",
  },
  es: {
    service: "Servicio",
    custom: "Personalizado...",
    server: "Servidor",
    key: "Clave de retransmisión",
  },
};

function StreamTab({
  locale,
  server,
  streamKey,
}: DrawingProps & { server: string; streamKey: string }) {
  const s = SETTINGS[locale];
  const t = STREAM[locale];
  return (
    <ObsWindow title={s.title} nav={s.nav} at={s.stream}>
      <Field n={1} label={t.service}>
        {t.custom}
      </Field>
      <Field n={2} label={t.server}>
        <code>
          <Address>{server}</Address>
        </code>
      </Field>
      <Field n={3} label={t.key}>
        <code>{streamKey}</code>
      </Field>
    </ObsWindow>
  );
}

/** The three fields that point OBS at Corneta. */
export const ObsStreamSettings = ({ locale }: DrawingProps) => (
  <StreamTab
    locale={locale}
    server="rtmp://127.0.0.1:1935/live"
    streamKey="obs"
  />
);

/** The same three fields, straight to Kick. */
export const ObsToKick = ({ locale }: DrawingProps) => (
  <StreamTab
    locale={locale}
    server="rtmps://…live-video.net/app"
    streamKey="••••••••••••••••"
  />
);

const OUTPUT: Copy<{
  mode: string;
  advanced: string;
  encoder: string;
  control: string;
  bitrate: string;
  keyframes: string;
  second: string;
}> = {
  "pt-BR": {
    mode: "Modo de saída",
    advanced: "Avançado",
    encoder: "Codificador de vídeo",
    control: "Controle da taxa de bits",
    bitrate: "Taxa de bits",
    keyframes: "Intervalo de keyframes",
    second: "2 s",
  },
  en: {
    mode: "Output Mode",
    advanced: "Advanced",
    encoder: "Video Encoder",
    control: "Rate Control",
    bitrate: "Bitrate",
    keyframes: "Keyframe interval",
    second: "2 s",
  },
  es: {
    mode: "Modo de salida",
    advanced: "Avanzado",
    encoder: "Codificador de vídeo",
    control: "Control de frecuencia",
    bitrate: "Tasa de bits",
    keyframes: "Intervalo de fotogramas clave",
    second: "2 s",
  },
};

/** The five fields of the Output tab that decide how the picture arrives. */
export function ObsOutputSettings({ locale }: DrawingProps) {
  const s = SETTINGS[locale];
  const t = OUTPUT[locale];
  return (
    <ObsWindow title={s.title} nav={s.nav} at={s.output}>
      <Field n={1} label={t.mode}>
        {t.advanced}
      </Field>
      <Field n={2} label={t.encoder}>
        NVIDIA NVENC H.264
      </Field>
      <Field n={3} label={t.control}>
        CBR
      </Field>
      <Field n={4} label={t.bitrate}>
        6000 Kbps
      </Field>
      <Field n={5} label={t.keyframes}>
        {t.second}
      </Field>
    </ObsWindow>
  );
}

const VIDEO: Copy<{ tab: string; base: string; scaled: string; fps: string }> =
  {
    "pt-BR": {
      tab: "Vídeo",
      base: "Resolução base (área de edição)",
      scaled: "Resolução de saída (escala)",
      fps: "Valores comuns de FPS",
    },
    en: {
      tab: "Video",
      base: "Base (Canvas) Resolution",
      scaled: "Output (Scaled) Resolution",
      fps: "Common FPS Values",
    },
    es: {
      tab: "Vídeo",
      base: "Resolución de la base (Lienzo)",
      scaled: "Resolución de salida (Escalada)",
      fps: "Valores comunes de FPS",
    },
  };

/** The size and the rate of the picture that leaves OBS. */
export function ObsVideoSettings({ locale }: DrawingProps) {
  const s = SETTINGS[locale];
  const t = VIDEO[locale];
  return (
    <ObsWindow title={s.title} nav={s.nav} at={t.tab}>
      <Field label={t.base}>1920x1080</Field>
      <Field n={1} label={t.scaled}>
        1920x1080
      </Field>
      <Field n={2} label={t.fps}>
        60
      </Field>
    </ObsWindow>
  );
}

const AUDIO: Copy<{
  tab: string;
  rate: string;
  channels: string;
  stereo: string;
}> = {
  "pt-BR": {
    tab: "Áudio",
    rate: "Taxa de amostragem",
    channels: "Canais",
    stereo: "Estéreo",
  },
  en: {
    tab: "Audio",
    rate: "Sample Rate",
    channels: "Channels",
    stereo: "Stereo",
  },
  es: {
    tab: "Audio",
    rate: "Frecuencia de muestreo",
    channels: "Canales",
    stereo: "Estéreo",
  },
};

/** The sound of the stream. */
export function ObsAudioSettings({ locale }: DrawingProps) {
  const s = SETTINGS[locale];
  const t = AUDIO[locale];
  return (
    <ObsWindow title={s.title} nav={s.nav} at={t.tab}>
      <Field n={1} label={t.rate}>
        48 kHz
      </Field>
      <Field label={t.channels}>{t.stereo}</Field>
    </ObsWindow>
  );
}

const STATS: Copy<{
  title: string;
  cpu: string;
  rendering: string;
  encoding: string;
  network: string;
  notes: readonly [title: string, text: string][];
}> = {
  "pt-BR": {
    title: "Estatísticas",
    cpu: "Uso de CPU",
    rendering: "Quadros perdidos devido à demora na renderização",
    encoding: "Quadros ignorados devido à demora na codificação",
    network: "Quadros perdidos (rede)",
    notes: [
      [
        "Placa de vídeo cheia.",
        "O OBS não montou a imagem a tempo, quase sempre porque o jogo usou a placa toda.",
      ],
      [
        "Codificador no limite.",
        "A imagem ficou pronta, mas comprimir demorou mais que um quadro.",
      ],
      [
        "Caminho até o destino.",
        "Com a Corneta, o destino é o próprio PC: aqui fica zerado mesmo com a internet ruim.",
      ],
    ],
  },
  en: {
    title: "Stats",
    cpu: "CPU Usage",
    rendering: "Frames missed due to rendering lag",
    encoding: "Skipped frames due to encoding lag",
    network: "Dropped Frames (Network)",
    notes: [
      [
        "Graphics card full.",
        "OBS didn't build the picture in time, almost always because the game took the whole card.",
      ],
      [
        "Encoder at its limit.",
        "The picture was ready, but compressing it took longer than one frame.",
      ],
      [
        "The way to the destination.",
        "With Corneta the destination is your own PC: this stays at zero even on bad internet.",
      ],
    ],
  },
  es: {
    title: "Estadísticas",
    cpu: "Uso de CPU",
    rendering: "Fotogramas perdidos por retraso de procesamiento",
    encoding: "Fotogramas omitidos por retraso en la codificación",
    network: "Fotogramas perdidos (Red)",
    notes: [
      [
        "Tarjeta gráfica llena.",
        "OBS no armó la imagen a tiempo, casi siempre porque el juego usó toda la tarjeta.",
      ],
      [
        "Codificador al límite.",
        "La imagen estaba lista, pero comprimirla tardó más que un fotograma.",
      ],
      [
        "El camino al destino.",
        "Con Corneta, el destino es tu propio PC: aquí queda en cero aunque internet falle.",
      ],
    ],
  },
};

/** The three counters of the Stats dock that tell which part fell behind. */
export function ObsStats({ locale }: DrawingProps) {
  const t = STATS[locale];
  const percent = (value: number) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 1,
    }).format(value);
  return (
    <>
      <ObsWindow title={t.title}>
        <Field label={t.cpu}>{percent(0.062)}</Field>
        <Field n={1} label={t.rendering}>
          <b>412 / 36000 ({percent(0.011)})</b>
        </Field>
        <Field n={2} label={t.encoding}>
          0 / 35588 ({percent(0)})
        </Field>
        <Field n={3} label={t.network}>
          0 ({percent(0)})
        </Field>
      </ObsWindow>
      <ol className="d-window__notes">
        {t.notes.map(([title, text], i) => (
          <li key={title}>
            <i className="d-number">{i + 1}</i>
            <span>
              <b>{title}</b> {text}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

const BROWSER: Copy<{
  sources: string;
  browser: string;
  others: readonly string[];
  properties: string;
  width: string;
  height: string;
}> = {
  "pt-BR": {
    sources: "Fontes",
    browser: "Navegador",
    others: ["Captura de jogo", "Dispositivo de captura de vídeo"],
    properties: "Propriedades de “Navegador”",
    width: "Largura",
    height: "Altura",
  },
  en: {
    sources: "Sources",
    browser: "Browser",
    others: ["Game Capture", "Video Capture Device"],
    properties: "Properties for “Browser”",
    width: "Width",
    height: "Height",
  },
  es: {
    sources: "Fuentes",
    browser: "Navegador",
    others: ["Captura de juego", "Dispositivo de captura de vídeo"],
    properties: "Propiedades de “Navegador”",
    width: "Ancho",
    height: "Alto",
  },
};

/** A Browser source on top of the others, with the address, the width and the height. */
export function ObsBrowserSource({ locale }: DrawingProps) {
  const t = BROWSER[locale];
  return (
    <div className="d-window-pair">
      <div className="d-window">
        <p className="d-window__bar">
          <b>OBS</b> {t.sources}
        </p>
        <ul className="d-window__list">
          <li className="is-at">
            <i className="d-number">1</i> {t.browser}
          </li>
          {t.others.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </div>
      <ObsWindow title={t.properties}>
        <Field n={2} label="URL">
          <code>
            <Address>http://127.0.0.1:7393/chat</Address>
          </code>
        </Field>
        <Field n={3} label={t.width}>
          1920
        </Field>
        <Field n={4} label={t.height}>
          1080
        </Field>
      </ObsWindow>
    </div>
  );
}

/** The same path in Streamlabs Desktop, in the words of its own guide, which is in English. */
export const StreamlabsSettings = () => (
  <ObsWindow program="Streamlabs" title="Settings › Stream">
    <Field n={1} label="Stream Type">
      Custom Streaming Server
    </Field>
    <Field n={2} label="URL">
      <code>
        <Address>rtmp://127.0.0.1:1935/live</Address>
      </code>
    </Field>
    <Field n={3} label="Stream Key">
      <code>obs</code>
    </Field>
  </ObsWindow>
);
