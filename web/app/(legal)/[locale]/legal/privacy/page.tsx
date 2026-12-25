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
  PrivacyBodyPt,
  privacyHeroPt,
  privacySectionsPt,
  privacyTldrPt,
} from "../_content/privacy.pt";
import {
  PrivacyBodyEn,
  privacyHeroEn,
  privacySectionsEn,
  privacyTldrEn,
} from "../_content/privacy.en";
import {
  PrivacyBodyEs,
  privacyHeroEs,
  privacySectionsEs,
  privacyTldrEs,
} from "../_content/privacy.es";
import { isLocale, OG_LOCALE, type Locale } from "@/lib/i18n";
import { LEGAL_ROUTES, legalAlternates, legalHref } from "@/lib/legal";
import { jsonLdScript, legalJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site";
import { socialImage } from "@/lib/social-image";

const PATH = LEGAL_ROUTES.privacy;

const META = {
  "pt-BR": {
    title: "Política de privacidade",
    description:
      "O que fica no seu computador, a telemetria opcional do aplicativo e as métricas cookieless do site, com opt-out e sem conta.",
    ogTitle: "Política de privacidade — Corneta",
    ogDescription:
      "O que a Corneta trata, o que fica só no seu computador e o que passa pelos nossos servidores.",
  },
  en: {
    title: "Privacy policy",
    description:
      "What stays on your computer, optional app telemetry, and cookieless website metrics with an opt-out and no account.",
    ogTitle: "Privacy policy — Corneta",
    ogDescription:
      "What Corneta processes, what stays on your computer only, and what passes through our servers.",
  },
  es: {
    title: "Política de privacidad",
    description:
      "Qué se queda en tu equipo, la telemetría opcional de la aplicación y las métricas sin cookies del sitio, que puedes desactivar, y todo sin cuenta.",
    ogTitle: "Política de privacidad — Corneta",
    ogDescription:
      "Qué datos trata Corneta, qué se queda solo en tu equipo y qué pasa por nuestros servidores.",
  },
} satisfies Record<Locale, Record<string, string>>;

const CONTENT = {
  "pt-BR": {
    hero: privacyHeroPt,
    tldr: privacyTldrPt,
    sections: privacySectionsPt,
    Body: PrivacyBodyPt,
  },
  en: {
    hero: privacyHeroEn,
    tldr: privacyTldrEn,
    sections: privacySectionsEn,
    Body: PrivacyBodyEn,
  },
  es: {
    hero: privacyHeroEs,
    tldr: privacyTldrEs,
    sections: privacySectionsEs,
    Body: PrivacyBodyEs,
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
      canonical: legalHref(locale, "privacy"),
      languages: legalAlternates("privacy"),
    },
    openGraph: {
      title: meta.ogTitle,
      description: meta.ogDescription,
      url: legalHref(locale, "privacy"),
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

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { hero, tldr, sections, Body } = CONTENT[locale];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(legalJsonLd("privacy", locale)),
        }}
      />

      <LegalHero
        locale={locale}
        kicker={hero.kicker}
        title={hero.title}
        intro={hero.intro}
        version="2.0"
        path={PATH}
      />

      <LegalLayout>
        <LegalToc locale={locale} sections={sections} />

        <LegalBody>
          <LegalBindingNotice locale={locale} path={PATH} />
          <LegalTldr locale={locale} points={tldr.points} note={tldr.note} />
          <Body />
          <LegalFoot locale={locale} other="terms" />
        </LegalBody>
      </LegalLayout>
    </>
  );
}
