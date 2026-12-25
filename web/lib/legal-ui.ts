// Keep legal chrome independent of the landing-page dictionary bundle.
import type { Locale } from "./i18n";
import {
  LEGAL_UPDATED_LABEL_EN,
  LEGAL_UPDATED_LABEL_ES,
  LEGAL_UPDATED_LABEL_PT,
} from "./legal";

export interface LegalUi {
  skipToDocument: string;
  brandHome: string;
  documentsNav: string;
  privacy: string;
  terms: string;
  tocLabel: string;
  tocTitle: string;
  tldrLabel: string;
  updatedAt: string;
  updatedLabel: string;
  version: string;
  languageChip: string;
  /** The link other languages show to this one, so it is written in this language. */
  readHere: string;
  back: string;
  sourceCode: string;
  todo: (what: string) => string;
  contactPlaceholder: string;
  binding?: { title: string; body: string; cta: string };
}

const PT: LegalUi = {
  skipToDocument: "Pular para o documento",
  brandHome: "Corneta — início",
  documentsNav: "Documentos",
  privacy: "Privacidade",
  terms: "Termos de uso",
  tocLabel: "Sumário do documento",
  tocTitle: "Neste documento",
  tldrLabel: "Em uma corneta",
  updatedAt: "Última atualização:",
  updatedLabel: LEGAL_UPDATED_LABEL_PT,
  version: "Versão",
  languageChip: "Português do Brasil",
  readHere: "Ler em português",
  back: "Voltar para a Corneta",
  sourceCode: "Código-fonte",
  todo: (what) => `[definir: ${what}]`,
  contactPlaceholder: "e-mail de contato",
};

const EN: LegalUi = {
  skipToDocument: "Skip to the document",
  brandHome: "Corneta — home",
  documentsNav: "Documents",
  privacy: "Privacy",
  terms: "Terms of use",
  tocLabel: "Table of contents",
  tocTitle: "In this document",
  tldrLabel: "The short version",
  updatedAt: "Last updated:",
  updatedLabel: LEGAL_UPDATED_LABEL_EN,
  version: "Version",
  languageChip: "English (translation)",
  readHere: "Read in English",
  back: "Back to Corneta",
  sourceCode: "Source code",
  todo: (what) => `[to define: ${what}]`,
  contactPlaceholder: "contact email",
  // Every translation must identify the binding Portuguese version.
  binding: {
    title: "This is a courtesy translation",
    body: "Corneta is operated from Brazil and these documents are written under Brazilian law — the Consumer Protection Code (CDC) and the General Data Protection Law (LGPD). The Portuguese version is the one that legally binds. This English text is here so you can understand what you agreed to; if the two ever disagree, the Portuguese one prevails.",
    cta: "Read the binding version",
  },
};

const ES: LegalUi = {
  skipToDocument: "Saltar al documento",
  brandHome: "Corneta — inicio",
  documentsNav: "Documentos",
  privacy: "Privacidad",
  terms: "Términos de uso",
  tocLabel: "Índice del documento",
  tocTitle: "En este documento",
  tldrLabel: "En pocas palabras",
  updatedAt: "Última actualización:",
  updatedLabel: LEGAL_UPDATED_LABEL_ES,
  version: "Versión",
  languageChip: "Español (traducción)",
  readHere: "Leer en español",
  back: "Volver a Corneta",
  sourceCode: "Código fuente",
  todo: (what) => `[por definir: ${what}]`,
  contactPlaceholder: "correo de contacto",
  binding: {
    title: "Esta es una traducción de cortesía",
    body: "Corneta se opera desde Brasil y estos documentos están escritos según la ley brasileña: el Código de Defensa del Consumidor (CDC) y la Ley General de Protección de Datos (LGPD). La versión en portugués es la que tiene validez legal. Este texto en español está aquí para que entiendas lo que aceptaste; si alguna vez las dos versiones no coinciden, prevalece la versión en portugués.",
    cta: "Leer la versión con validez legal",
  },
};

const UI: Record<Locale, LegalUi> = { "pt-BR": PT, en: EN, es: ES };

export function legalUi(locale: Locale): LegalUi {
  return UI[locale];
}
