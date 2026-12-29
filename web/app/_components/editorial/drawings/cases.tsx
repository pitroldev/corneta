import {
  AppWindow,
  Ban,
  Bomb,
  Braces,
  ChartColumn,
  Clapperboard,
  CodeXml,
  Crown,
  FileKey,
  FolderOpen,
  Gauge,
  Image as ImageIcon,
  ImageOff,
  Info,
  Keyboard,
  KeyRound,
  LockKeyhole,
  MessageSquare,
  MicOff,
  MonitorX,
  MousePointerClick,
  Music,
  Palette,
  Pencil,
  PowerOff,
  Server,
  Settings,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  TriangleAlert,
  Type,
  UserPlus,
  UserRound,
  Users,
  Volume1,
  Wallet,
  Wifi,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../ui";
import { Title, type Copy, type DrawingProps } from "./parts";

type Tone = "yes" | "else" | "no";

interface Told {
  title: string;
  verdicts: Partial<Record<Tone, string>>;
  /** When every case has an answer of its own. */
  answers?: readonly string[];
  cases: readonly string[];
}

/** What happens to each thing, as a picture, a line and a short verdict at its foot. */
function Cases({
  title,
  verdicts,
  answers,
  cases,
  marks,
}: Told & { marks: readonly (readonly [LucideIcon, Tone])[] }) {
  return (
    <div className="d-cases">
      <Title>{title}</Title>
      <ul>
        {marks.map(([Icon, tone], index) => (
          <li key={cases[index]} className={cn(tone !== "yes" && `is-${tone}`)}>
            <Icon aria-hidden="true" />
            <span>{cases[index]}</span>
            <b>{answers?.[index] ?? verdicts[tone]}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PAUSE: Copy<Told> = {
  "pt-BR": {
    title: "A tela JÁ VOLTO segura a live se…",
    verdicts: { yes: "segura", else: "aperte o botão", no: "não segura" },
    cases: [
      "O OBS fechou ou travou",
      "Você apertou JÁ VOLTO",
      "O jogo ficou preto no OBS",
      "A internet caiu",
      "O PC desligou ou travou",
      "A Corneta foi fechada",
    ],
  },
  en: {
    title: "The BE RIGHT BACK screen holds the stream if…",
    verdicts: { yes: "it holds", else: "press the button", no: "it can't" },
    cases: [
      "OBS closed or froze",
      "You pressed BE RIGHT BACK",
      "The game went black in OBS",
      "The internet went down",
      "The PC shut down or froze",
      "Corneta was closed",
    ],
  },
  es: {
    title: "La pantalla YA VUELVO retiene el stream si…",
    verdicts: {
      yes: "lo retiene",
      else: "pulsa el botón",
      no: "no lo retiene",
    },
    cases: [
      "OBS se cerró o se trabó",
      "Pulsaste YA VUELVO",
      "El juego quedó negro en OBS",
      "Se cayó el internet",
      "El PC se apagó o se trabó",
      "Se cerró Corneta",
    ],
  },
};

export const PauseHolds = ({ locale }: DrawingProps) => (
  <Cases
    {...PAUSE[locale]}
    marks={[
      [MonitorX, "yes"],
      [MousePointerClick, "yes"],
      [ImageOff, "else"],
      [WifiOff, "no"],
      [PowerOff, "no"],
      [AppWindow, "no"],
    ]}
  />
);

const BACKUP: Copy<Told> = {
  "pt-BR": {
    title: "O que vai no arquivo",
    verdicts: { yes: "vai junto", else: "fica no PC antigo" },
    cases: [
      "Plataformas, perfis e qualidade",
      "Canais do chat, estilos e contadores",
      "Atalhos, proteções e idioma",
      "Chaves, logins e a senha do OBS",
      "Fotos, vídeos e sons que você usou",
      "Relatórios e gravações",
    ],
  },
  en: {
    title: "What goes in the file",
    verdicts: { yes: "goes with it", else: "stays on the old PC" },
    cases: [
      "Platforms, profiles and quality",
      "Chat channels, styles and counters",
      "Hotkeys, protections and language",
      "Keys, sign-ins and the OBS password",
      "Pictures, videos and sounds you used",
      "Reports and recordings",
    ],
  },
  es: {
    title: "Qué va en el archivo",
    verdicts: { yes: "va incluido", else: "se queda en el PC viejo" },
    cases: [
      "Plataformas, perfiles y calidad",
      "Canales del chat, estilos y contadores",
      "Atajos, protecciones e idioma",
      "Claves, cuentas y la contraseña de OBS",
      "Fotos, videos y sonidos que usaste",
      "Informes y grabaciones",
    ],
  },
};

export const BackupFile = ({ locale }: DrawingProps) => (
  <Cases
    {...BACKUP[locale]}
    marks={[
      [Gauge, "yes"],
      [Sparkles, "yes"],
      [Keyboard, "yes"],
      [KeyRound, "else"],
      [ImageIcon, "else"],
      [Clapperboard, "else"],
    ]}
  />
);

const DIAGNOSTIC: Copy<Told> = {
  "pt-BR": {
    title: "O que tem dentro do arquivo",
    verdicts: { yes: "entra", else: "fica de fora" },
    cases: [
      "A versão da Corneta e a do sistema",
      "Quais proteções estão ligadas",
      "Os últimos erros, em código",
      "Chaves, senhas e logins",
      "Nome do canal, título e mensagens do chat",
      "Pastas, nome do PC e endereço de internet",
    ],
  },
  en: {
    title: "What's inside the file",
    verdicts: { yes: "goes in", else: "stays out" },
    cases: [
      "The Corneta version and the system's",
      "Which protections are on",
      "The latest errors, as codes",
      "Keys, passwords and sign-ins",
      "Channel name, title and chat messages",
      "Folders, PC name and internet address",
    ],
  },
  es: {
    title: "Qué hay dentro del archivo",
    verdicts: { yes: "entra", else: "queda fuera" },
    cases: [
      "La versión de Corneta y la del sistema",
      "Qué protecciones están activadas",
      "Los últimos errores, en código",
      "Claves, contraseñas y cuentas",
      "Nombre del canal, título y mensajes del chat",
      "Carpetas, nombre del PC y dirección de internet",
    ],
  },
};

export const DiagnosticFile = ({ locale }: DrawingProps) => (
  <Cases
    {...DIAGNOSTIC[locale]}
    marks={[
      [Info, "yes"],
      [ShieldCheck, "yes"],
      [TriangleAlert, "yes"],
      [KeyRound, "else"],
      [MessageSquare, "else"],
      [FolderOpen, "else"],
    ]}
  />
);

const LEAVING: Copy<Told> = {
  "pt-BR": {
    title: "Do Restream pra Corneta",
    verdicts: { yes: "você ganha", else: "continua", no: "você perde" },
    cases: [
      "Várias plataformas sem pagar por mês",
      "As chaves só no seu PC",
      "Os chats juntos numa tela",
      "O relatório depois da live",
      "Gastar pouca internet",
      "Estúdio no navegador, com convidados",
    ],
  },
  en: {
    title: "From Restream to Corneta",
    verdicts: { yes: "you gain", else: "you keep", no: "you lose" },
    cases: [
      "Several platforms with no monthly bill",
      "The keys only on your PC",
      "All the chats on one screen",
      "A report after the stream",
      "Using little internet",
      "A browser studio, with guests",
    ],
  },
  es: {
    title: "De Restream a Corneta",
    verdicts: { yes: "ganas", else: "sigue igual", no: "pierdes" },
    cases: [
      "Varias plataformas sin pagar por mes",
      "Las claves solo en tu PC",
      "Los chats juntos en una pantalla",
      "El informe después del stream",
      "Gastar poco internet",
      "Estudio en el navegador, con invitados",
    ],
  },
};

export const LeavingRestream = ({ locale }: DrawingProps) => (
  <Cases
    {...LEAVING[locale]}
    marks={[
      [Wallet, "yes"],
      [LockKeyhole, "yes"],
      [MessageSquare, "else"],
      [ChartColumn, "else"],
      [Wifi, "no"],
      [Users, "no"],
    ]}
  />
);

const ELSEWHERE: Copy<Told> = {
  "pt-BR": {
    title: "Nestes casos, use outra",
    verdicts: {},
    answers: ["a nuvem", "o Restream", "o Aitum Vertical", "um plugin do OBS"],
    cases: [
      "Falta internet pra mandar um vídeo por plataforma",
      "Você recebe convidados por vídeo",
      "Você quer montar outra cena pra live em pé",
      "Você não quer mais um programa aberto",
    ],
  },
  en: {
    title: "In these cases, pick another one",
    verdicts: {},
    answers: ["the cloud", "Restream", "Aitum Vertical", "an OBS plugin"],
    cases: [
      "You're short on internet for one video per platform",
      "You have guests on video",
      "You want to build another scene for the vertical stream",
      "You don't want one more program open",
    ],
  },
  es: {
    title: "En estos casos, usa otra",
    verdicts: {},
    answers: ["la nube", "Restream", "Aitum Vertical", "un plugin de OBS"],
    cases: [
      "Te falta internet para un video por plataforma",
      "Recibes invitados por video",
      "Quieres armar otra escena para el stream vertical",
      "No quieres un programa más abierto",
    ],
  },
};

export const NotCorneta = ({ locale }: DrawingProps) => (
  <Cases
    {...ELSEWHERE[locale]}
    marks={[
      [WifiOff, "else"],
      [Users, "else"],
      [Smartphone, "else"],
      [AppWindow, "else"],
    ]}
  />
);

const SAFE: Copy<Told> = {
  "pt-BR": {
    title: "Pode mostrar na live ou mandar pra alguém?",
    verdicts: { yes: "pode", no: "nunca" },
    cases: [
      "O nome do seu canal",
      "O endereço do servidor",
      "O diagnóstico da Corneta",
      "A chave de transmissão",
      "A tela Transmissão do OBS",
      "O arquivo exportado de um plugin de multistream",
    ],
  },
  en: {
    title: "Can you show it on stream or send it to someone?",
    verdicts: { yes: "yes", no: "never" },
    cases: [
      "The name of your channel",
      "The server address",
      "Corneta's diagnostics file",
      "The stream key",
      "The Stream page of the OBS settings",
      "The export file of a multistream plugin",
    ],
  },
  es: {
    title: "¿Se puede mostrar en el stream o enviar a alguien?",
    verdicts: { yes: "sí", no: "nunca" },
    cases: [
      "El nombre de tu canal",
      "La dirección del servidor",
      "El diagnóstico de Corneta",
      "La clave de transmisión",
      "La pantalla Emisión de OBS",
      "El archivo exportado de un plugin de multistream",
    ],
  },
};

export const SafeToShow = ({ locale }: DrawingProps) => (
  <Cases
    {...SAFE[locale]}
    marks={[
      [UserRound, "yes"],
      [Server, "yes"],
      [ShieldCheck, "yes"],
      [KeyRound, "no"],
      [Settings, "no"],
      [FileKey, "no"],
    ]}
  />
);

const VOLUME: Copy<Told> = {
  "pt-BR": {
    title: "O que o Volume certo resolve",
    verdicts: { yes: "resolve", no: "não resolve" },
    cases: [
      "A live inteira baixa",
      "Uma cena bem mais alta que a outra",
      "O susto quando alguma coisa explode",
      "Música mais alta que a sua voz",
      "Som que já chega estourado do microfone",
      "Microfone mudo ou errado",
    ],
  },
  en: {
    title: "What Steady volume fixes",
    verdicts: { yes: "fixes it", no: "can't fix it" },
    cases: [
      "The whole stream too quiet",
      "One scene much louder than another",
      "The scare when something explodes",
      "Music louder than your voice",
      "Sound that already arrives distorted from the mic",
      "A muted or wrong microphone",
    ],
  },
  es: {
    title: "Qué resuelve Volumen parejo",
    verdicts: { yes: "lo resuelve", no: "no lo resuelve" },
    cases: [
      "Todo el stream bajo",
      "Una escena mucho más fuerte que otra",
      "El susto cuando algo explota",
      "Música más fuerte que tu voz",
      "Sonido que ya llega saturado del micrófono",
      "Un micrófono en silencio o equivocado",
    ],
  },
};

export const VolumeFixes = ({ locale }: DrawingProps) => (
  <Cases
    {...VOLUME[locale]}
    marks={[
      [Volume1, "yes"],
      [Shuffle, "yes"],
      [Bomb, "yes"],
      [Music, "no"],
      [Zap, "no"],
      [MicOff, "no"],
    ]}
  />
);

const SIGN_IN: Copy<Told> = {
  "pt-BR": {
    title: "O que a Corneta faz com a sua conta",
    verdicts: { yes: "sozinha", else: "só quando você manda", no: "nunca" },
    cases: [
      "Buscar a chave da live",
      "Avisar quem começou a seguir",
      "Trocar título, jogo e tags",
      "Escrever no chat",
      "Apagar mensagem ou banir alguém",
      "Ver a sua senha",
    ],
  },
  en: {
    title: "What Corneta does with your account",
    verdicts: { yes: "by itself", else: "only when you say so", no: "never" },
    cases: [
      "Get the stream key",
      "Tell you who just followed",
      "Change title, game and tags",
      "Write in the chat",
      "Delete a message or ban someone",
      "See your password",
    ],
  },
  es: {
    title: "Qué hace Corneta con tu cuenta",
    verdicts: { yes: "sola", else: "solo cuando tú lo pides", no: "nunca" },
    cases: [
      "Traer la clave del stream",
      "Avisar quién empezó a seguirte",
      "Cambiar título, juego y etiquetas",
      "Escribir en el chat",
      "Borrar un mensaje o banear a alguien",
      "Ver tu contraseña",
    ],
  },
};

export const WhatLoginDoes = ({ locale }: DrawingProps) => (
  <Cases
    {...SIGN_IN[locale]}
    marks={[
      [KeyRound, "yes"],
      [UserPlus, "yes"],
      [Pencil, "else"],
      [MessageSquare, "else"],
      [Ban, "else"],
      [LockKeyhole, "no"],
    ]}
  />
);

const STYLE: Copy<Told> = {
  "pt-BR": {
    title: "O que vai no código do estilo",
    verdicts: { yes: "vai junto", else: "fica com você" },
    cases: [
      "As cores",
      "As letras",
      "Os enfeites",
      "As suas imagens",
      "O seu CSS",
      "O seu HTML",
    ],
  },
  en: {
    title: "What goes in the style code",
    verdicts: { yes: "goes with it", else: "stays with you" },
    cases: [
      "The colors",
      "The fonts",
      "The decorations",
      "Your pictures",
      "Your CSS",
      "Your HTML",
    ],
  },
  es: {
    title: "Qué va en el código del estilo",
    verdicts: { yes: "va incluido", else: "se queda contigo" },
    cases: [
      "Los colores",
      "Las letras",
      "Los adornos",
      "Tus imágenes",
      "Tu CSS",
      "Tu HTML",
    ],
  },
};

export const StyleCode = ({ locale }: DrawingProps) => (
  <Cases
    {...STYLE[locale]}
    marks={[
      [Palette, "yes"],
      [Type, "yes"],
      [Crown, "yes"],
      [ImageIcon, "else"],
      [Braces, "else"],
      [CodeXml, "else"],
    ]}
  />
);
