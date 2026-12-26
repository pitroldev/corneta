/** Fonts the overlays can use without anything installed; fonts.css loads their files. */
import { LOOK_KEYS, OPTIONS, type Look } from "./options";

export const FONT_GROUPS = [
  "clean",
  "round",
  "poster",
  "tech",
  "pixel",
  "hand",
  "fantasy",
  "print",
] as const;
export type FontGroup = (typeof FONT_GROUPS)[number];

export interface OverlayFont {
  id: string;
  name: string;
  group: FontGroup;
  /** Lightest and heaviest drawing; equal when the font has a single one. */
  weights: readonly [number, number];
}

const font = (
  id: string,
  name: string,
  group: FontGroup,
  lightest = 400,
  heaviest = lightest,
): OverlayFont => ({ id, name, group, weights: [lightest, heaviest] });

export const FONTS: readonly OverlayFont[] = [
  font("inter", "Inter", "clean", 100, 900),
  font("montserrat", "Montserrat", "clean", 100, 900),
  font("rubik", "Rubik", "clean", 300, 900),
  font("space-grotesk", "Space Grotesk", "clean", 300, 700),
  font("oswald", "Oswald", "clean", 200, 700),
  font("unbounded", "Unbounded", "clean", 200, 900),
  font("poppins", "Poppins", "clean", 400, 900),
  font("outfit", "Outfit", "clean", 100, 900),
  font("lexend", "Lexend", "clean", 100, 900),
  font("sora", "Sora", "clean", 100, 800),
  font("kanit", "Kanit", "clean", 400, 800),
  font("dosis", "Dosis", "clean", 200, 800),
  font("bricolage-grotesque", "Bricolage Grotesque", "clean", 200, 800),

  font("baloo-2", "Baloo 2", "round", 400, 800),
  font("fredoka", "Fredoka", "round", 300, 700),
  font("nunito", "Nunito", "round", 200, 900),
  font("quicksand", "Quicksand", "round", 300, 700),
  font("comfortaa", "Comfortaa", "round", 300, 700),
  font("chewy", "Chewy", "round"),
  font("cherry-bomb-one", "Cherry Bomb One", "round"),
  font("varela-round", "Varela Round", "round"),
  font("sniglet", "Sniglet", "round", 400, 800),
  font("dynapuff", "DynaPuff", "round", 400, 700),
  font("grandstander", "Grandstander", "round", 100, 900),
  font("concert-one", "Concert One", "round"),

  font("anton", "Anton", "poster"),
  font("bebas-neue", "Bebas Neue", "poster"),
  font("bangers", "Bangers", "poster"),
  font("luckiest-guy", "Luckiest Guy", "poster"),
  font("titan-one", "Titan One", "poster"),
  font("lilita-one", "Lilita One", "poster"),
  font("alfa-slab-one", "Alfa Slab One", "poster"),
  font("passion-one", "Passion One", "poster", 400, 700),
  font("boogaloo", "Boogaloo", "poster"),
  font("archivo-black", "Archivo Black", "poster"),
  font("bowlby-one", "Bowlby One", "poster"),
  font("staatliches", "Staatliches", "poster"),
  font("shrikhand", "Shrikhand", "poster"),
  font("rubik-mono-one", "Rubik Mono One", "poster"),
  font("sigmar-one", "Sigmar One", "poster"),
  font("carter-one", "Carter One", "poster"),
  font("righteous", "Righteous", "poster"),
  font("paytone-one", "Paytone One", "poster"),
  font("londrina-solid", "Londrina Solid", "poster", 400, 900),
  font("chango", "Chango", "poster"),
  font("fugaz-one", "Fugaz One", "poster"),

  font("orbitron", "Orbitron", "tech", 400, 900),
  font("exo-2", "Exo 2", "tech", 100, 900),
  font("rajdhani", "Rajdhani", "tech", 500, 700),
  font("chakra-petch", "Chakra Petch", "tech", 500, 700),
  font("audiowide", "Audiowide", "tech"),
  font("russo-one", "Russo One", "tech"),
  font("black-ops-one", "Black Ops One", "tech"),
  font("teko", "Teko", "tech", 300, 700),
  font("bungee", "Bungee", "tech"),
  font("faster-one", "Faster One", "tech"),
  font("oxanium", "Oxanium", "tech", 200, 800),
  font("michroma", "Michroma", "tech"),
  font("tektur", "Tektur", "tech", 400, 900),
  font("zen-dots", "Zen Dots", "tech"),
  font("goldman", "Goldman", "tech", 400, 700),
  font("share-tech-mono", "Share Tech Mono", "tech"),
  font("wallpoet", "Wallpoet", "tech"),

  font("press-start-2p", "Press Start 2P", "pixel"),
  font("vt323", "VT323", "pixel"),
  font("silkscreen", "Silkscreen", "pixel", 400, 700),
  font("pixelify-sans", "Pixelify Sans", "pixel", 400, 700),
  font("jersey-10", "Jersey 10", "pixel"),
  font("tiny5", "Tiny5", "pixel"),
  font("handjet", "Handjet", "pixel", 100, 900),
  font("sixtyfour", "Sixtyfour", "pixel"),

  font("permanent-marker", "Permanent Marker", "hand"),
  font("caveat", "Caveat", "hand", 400, 700),
  font("patrick-hand", "Patrick Hand", "hand"),
  font("kalam", "Kalam", "hand", 400, 700),
  font("gochi-hand", "Gochi Hand", "hand"),
  font("pacifico", "Pacifico", "hand"),
  font("lobster", "Lobster", "hand"),
  font("sedgwick-ave-display", "Sedgwick Ave Display", "hand"),
  font("architects-daughter", "Architects Daughter", "hand"),
  font("shadows-into-light", "Shadows Into Light", "hand"),
  font("indie-flower", "Indie Flower", "hand"),
  font("amatic-sc", "Amatic SC", "hand", 400, 700),
  font("rock-salt", "Rock Salt", "hand"),
  font("satisfy", "Satisfy", "hand"),
  font("dancing-script", "Dancing Script", "hand", 400, 700),
  font("kaushan-script", "Kaushan Script", "hand"),
  font("gloria-hallelujah", "Gloria Hallelujah", "hand"),
  font("caveat-brush", "Caveat Brush", "hand"),
  font("knewave", "Knewave", "hand"),

  font("creepster", "Creepster", "fantasy"),
  font("nosifer", "Nosifer", "fantasy"),
  font("metal-mania", "Metal Mania", "fantasy"),
  font("rubik-wet-paint", "Rubik Wet Paint", "fantasy"),
  font("rubik-glitch", "Rubik Glitch", "fantasy"),
  font("uncial-antiqua", "Uncial Antiqua", "fantasy"),
  font("medievalsharp", "MedievalSharp", "fantasy"),
  font("cinzel", "Cinzel", "fantasy", 400, 900),
  font("grenze-gotisch", "Grenze Gotisch", "fantasy", 100, 900),
  font("pirata-one", "Pirata One", "fantasy"),
  font("new-rocker", "New Rocker", "fantasy"),
  font("frijole", "Frijole", "fantasy"),
  font("jacquard-24", "Jacquard 24", "fantasy"),
  font("eater", "Eater", "fantasy"),
  font("rubik-bubbles", "Rubik Bubbles", "fantasy"),
  font("henny-penny", "Henny Penny", "fantasy"),

  font("special-elite", "Special Elite", "print"),
  font("courier-prime", "Courier Prime", "print", 400, 700),
  font("jetbrains-mono", "JetBrains Mono", "print", 100, 800),
  font("playfair-display", "Playfair Display", "print", 400, 900),
  font("abril-fatface", "Abril Fatface", "print"),
  font("monoton", "Monoton", "print"),
  font("rye", "Rye", "print"),
  font("limelight", "Limelight", "print"),
  font("dm-serif-display", "DM Serif Display", "print"),
  font("fraunces", "Fraunces", "print", 100, 900),
  font("fascinate-inline", "Fascinate Inline", "print"),
  font("bungee-shade", "Bungee Shade", "print"),
  font("ultra", "Ultra", "print"),
];

const BY_ID = new Map(FONTS.map((entry) => [entry.id, entry]));
export const fontById = (id: string): OverlayFont | undefined => BY_ID.get(id);

/** Marks a font installed on the computer, which only its name can load. */
const LOCAL = "local:";
const LOCAL_NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._&+,'()-]{0,63}$/u;

export const localFont = (family: string): string => LOCAL + family;
export const localFamily = (id: string): string | null =>
  id.startsWith(LOCAL) ? id.slice(LOCAL.length) : null;

export const isFont = (id: string): boolean =>
  id === "" || BY_ID.has(id) || LOCAL_NAME.test(localFamily(id) ?? "");

/** Named apart from an installed copy, so a page without a chosen font keeps the letters it had. */
export const familyOf = (entry: OverlayFont): string => `Corneta ${entry.name}`;

export const BASE_FAMILY = '"Baloo 2", "Segoe UI", system-ui, sans-serif';

export function fontStack(id: string): string {
  const entry = BY_ID.get(id);
  const family = entry ? familyOf(entry) : localFamily(id);
  return family ? `"${family}", ${BASE_FAMILY}` : BASE_FAMILY;
}

const TYPEFACES = LOOK_KEYS.filter((key) => OPTIONS[key].kind === "font");

export const needsFontFiles = (look: Look): boolean =>
  TYPEFACES.some((key) => BY_ID.has(String(look[key])));

/** The rules are not small, so pages that never chose a font do not carry them. */
export const loadFonts = (): void => void import("./fonts.css");

/** Whether code of the streamer asks for one of these. */
export const namesFont = (code: string): boolean => code.includes("Corneta ");
