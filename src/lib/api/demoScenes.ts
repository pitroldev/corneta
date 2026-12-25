import type { Locale } from "../i18n/locale";

/** Drawn stand-ins for what OBS would show in each scene. */
const drawing = (body: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${body}</svg>`,
  );

const streamer = (x: number, y: number, size: number) =>
  `<g transform="translate(${x} ${y}) scale(${size})">` +
  '<path d="M-26 46c0-20 11-29 26-29s26 9 26 29z" fill="#d8563a"/>' +
  '<path d="M-5 8H5v13H-5z" fill="#b97b52"/>' +
  '<circle r="13" fill="#d99a6c"/>' +
  '<path d="M-14 0c-3-24 31-24 28 0-3-9-9-11-14-11S-11-9-14 0z" fill="#3a2417"/>' +
  '<path d="M-15-3a15 15 0 0 1 30 0" fill="none" stroke="#191410" stroke-width="3"/>' +
  '<path d="M-18-5h6v11h-6zM12-5h6v11h-6z" fill="#191410"/>' +
  "</g>";

const GAME = drawing(
  '<rect width="320" height="180" fill="#8fd0ee"/>' +
    '<circle cx="58" cy="42" r="17" fill="#ffe9a3"/>' +
    '<path d="M0 104l52-46 38 30 48-52 62 62 44-34 76 52v64H0z" fill="#5f97b3"/>' +
    '<path d="M0 128q80-26 160-4t160-6v62H0z" fill="#3f8a56"/>' +
    '<path d="M0 148h320v32H0z" fill="#2c6340"/>' +
    '<path d="M116 104h46v9h-46zM196 82h38v9h-38z" fill="#8a5a33"/>' +
    '<path d="M116 100h46v5h-46zM196 78h38v5h-38z" fill="#69b86a"/>' +
    '<path d="M150 124h22v24h-22z" fill="#d8563a"/>' +
    '<path d="M153 108h16v16h-16z" fill="#f0c08d"/>' +
    '<path d="M151 104h20v7h-20z" fill="#ffb323"/>' +
    '<path d="M172 128l22-8v5l-22 8z" fill="#e8edf0"/>' +
    '<path d="M208 128h20v20h-20z" fill="#5b3f86"/>' +
    '<path d="M212 133h4v4h-4zM220 133h4v4h-4z" fill="#fff"/>' +
    '<path d="M12 12h64v8H12z" fill="#1c2a33" opacity=".7"/>' +
    '<path d="M14 14h44v4H14z" fill="#ff5a36"/>' +
    '<path d="M221 119h93v55h-93z" fill="#241a2e" stroke="#ffb323" stroke-width="2"/>' +
    streamer(267, 144, 0.65),
);

const TALK = drawing(
  '<rect width="320" height="180" fill="#2b2036"/>' +
    '<path d="M0 0h320v116H0z" fill="#38294a"/>' +
    '<path d="M22 26h70v5H22zM22 62h48v5H22z" fill="#6d4a35"/>' +
    '<path d="M28 10h7v16h-7zM38 14h6v12h-6zM47 8h8v18h-8zM28 46h9v16h-9zM42 50h7v12h-7z" fill="#ffb323"/>' +
    '<path d="M60 13h6v13h-6zM70 17h9v9h-9zM54 48h7v14h-7z" fill="#5fc8c0"/>' +
    '<rect x="196" y="18" width="106" height="140" rx="6" fill="#1a1322"/>' +
    [30, 46, 62, 78, 94, 110, 126]
      .map(
        (y, i) =>
          `<rect x="206" y="${y}" width="${[24, 18, 28, 20, 26, 16, 22][i]}" height="6" rx="3" fill="${["#9b6bff", "#56e39b", "#ff5a36"][i % 3]}"/>` +
          `<rect x="${[236, 230, 240, 232, 238, 228, 234][i]}" y="${y}" width="${[50, 38, 44, 56, 30, 52, 40][i]}" height="6" rx="3" fill="#8b7f99"/>`,
      )
      .join("") +
    '<path d="M0 158h320v22H0z" fill="#1f1727"/>' +
    streamer(100, 84, 1.95) +
    '<path d="M150 128l26-20 4 5-25 21z" fill="#191410"/>' +
    '<circle cx="176" cy="107" r="9" fill="#2c2620"/>',
);

const BREAK = drawing(
  '<rect width="320" height="180" fill="#2a1c00"/>' +
    '<path d="M0 0h40L0 40zM80 0h40L0 120V80zM160 0h40L20 180h-20v-20zM240 0h40L100 180H60zM320 0v40L180 180h-40zM320 80v40l-60 60h-40zM320 160v20h-20z" fill="#33240a"/>' +
    '<rect x="112" y="42" width="96" height="96" rx="16" fill="#ffb323"/>' +
    '<path d="M136 78h40v22a16 16 0 0 1-16 16h-8a16 16 0 0 1-16-16zM176 82h6a9 9 0 0 1 0 18h-6v-5h5a4 4 0 0 0 0-8h-5zM146 60q5 5 0 12M157 60q5 5 0 12M168 60q5 5 0 12" fill="#2a1c00"/>',
);

/** Scenes of a pretend OBS, named in the streamer's language. */
export const demoScenes = (locale: Locale): Record<string, string> =>
  ({
    "pt-BR": { Jogo: GAME, "Só conversa": TALK, Intervalo: BREAK },
    en: { Game: GAME, "Just chatting": TALK, Break: BREAK },
    es: { Juego: GAME, "Solo charla": TALK, Pausa: BREAK },
  })[locale];
