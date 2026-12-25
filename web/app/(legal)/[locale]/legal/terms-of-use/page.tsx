import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  LegalBindingNotice,
  LegalFoot,
  LegalHero,
  LegalBody,
  LegalLayout,
  LegalTldr,
  LegalToc,
} from "../_components/legal-chrome";
import {
  TermsBodyPt,
  termsHeroPt,
  termsSectionsPt,
  termsTldrPt,
} from "../_content/terms.pt";
import {
  TermsBodyEn,
  termsHeroEn,
  termsSectionsEn,
  termsTldrEn,
} from "../_content/terms.en";
import {
  TermsBodyEs,
  termsHeroEs,
  termsSectionsEs,
  termsTldrEs,
} from "../_content/terms.es";
import { isLocale, OG_LOCALE, type Locale } from "@/lib/i18n";
import {
  LEGAL_ROUTES,
  TERMS_UPDATED_ISO,
  TERMS_UPDATED_LABEL_EN,
  TERMS_UPDATED_LABEL_ES,
  TERMS_UPDATED_LABEL_PT,
  legalAlternates,
  legalHref,
} from "@/lib/legal";
import { jsonLdScript, legalJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { socialImage } from "@/lib/social-image";

const PATH = LEGAL_ROUTES.terms;

const META = {
  "pt-BR": {
    title: "Termos de uso",
    description:
      "As regras de uso da Corneta: licença MIT, componentes de terceiros, responsabilidades de quem transmite, recursos experimentais e limites de garantia.",
    ogTitle: "Termos de uso — Corneta",
    ogDescription:
      "Licença, responsabilidades de quem transmite, recursos experimentais e limites de garantia.",
  },
  en: {
    title: "Terms of use",
    description:
      "Corneta's rules of use: MIT licence, third-party components, what's on you when you stream, experimental features and warranty limits.",
    ogTitle: "Terms of use — Corneta",
    ogDescription:
      "Licence, what's on you when you stream, experimental features and warranty limits.",
  },
  es: {
    title: "Términos de uso",
    description:
      "Las reglas de uso de Corneta: licencia MIT, componentes de terceros, responsabilidades de quien transmite, funciones experimentales y límites de garantía.",
    ogTitle: "Términos de uso — Corneta",
    ogDescription:
      "Licencia, responsabilidades de quien transmite, funciones experimentales y límites de garantía.",
  },
} satisfies Record<Locale, Record<string, string>>;

const CONTENT = {
  "pt-BR": {
    hero: termsHeroPt,
    tldr: termsTldrPt,
    sections: termsSectionsPt,
    updatedLabel: TERMS_UPDATED_LABEL_PT,
    Body: TermsBodyPt,
  },
  en: {
    hero: termsHeroEn,
    tldr: termsTldrEn,
    sections: termsSectionsEn,
    updatedLabel: TERMS_UPDATED_LABEL_EN,
    Body: TermsBodyEn,
  },
  es: {
    hero: termsHeroEs,
    tldr: termsTldrEs,
    sections: termsSectionsEs,
    updatedLabel: TERMS_UPDATED_LABEL_ES,
    Body: TermsBodyEs,
  },
} satisfies Record<Locale, unknown>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const meta = META[locale];
  return {
    metadataBase: siteUrl,
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: legalHref(locale, "terms"),
      languages: legalAlternates("terms"),
    },
    openGraph: {
      title: meta.ogTitle,
      description: meta.ogDescription,
      url: legalHref(locale, "terms"),
      locale: OG_LOCALE[locale],
      images: [socialImage(locale)],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.ogTitle,
      description: meta.ogDescription,
      images: [socialImage(locale)],
    },
  };
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { hero, tldr, sections, updatedLabel, Body } = CONTENT[locale];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(legalJsonLd("terms", locale)),
        }}
      />

      <LegalHero
        locale={locale}
        kicker={hero.kicker}
        title={hero.title}
        intro={hero.intro}
        version="1.1"
        updated={{ iso: TERMS_UPDATED_ISO, label: updatedLabel }}
        path={PATH}
      />

      <LegalLayout>
        <LegalToc locale={locale} sections={sections} />

        <LegalBody>
          <LegalBindingNotice locale={locale} path={PATH} />
          <LegalTldr locale={locale} points={tldr.points} note={tldr.note} />
          <Body />
          <LegalFoot locale={locale} other="privacy" />
        </LegalBody>
      </LegalLayout>
    </>
  );
}
