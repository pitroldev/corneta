import { notFound } from "next/navigation";
import { homeJsonLd, jsonLdScript } from "@/lib/seo";
import { isLocale, translator } from "@/lib/i18n";
import { barsCopy } from "@/lib/live-copy";
import { films } from "@/lib/lp-media";
import { showsNextVersion } from "@/lib/server/download";
import { BarsLayer } from "@/app/_bars/bars-layer";
import "@/app/_bars/bars.css";
import "@/app/_bars/phone.css";
import { Hero, SiteHeader, SkipLink } from "@/app/_sections/hero";
import { Film, How } from "@/app/_sections/how";
import { Brb, Chat, Drop, GameChat, Look, Phone } from "@/app/_sections/live";
import { Recap, Upright } from "@/app/_sections/clip";
import { Platforms } from "@/app/_sections/steps";
import { Price } from "@/app/_sections/price";
import { Faq, FinalCta, SiteFooter } from "@/app/_sections/closing";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = translator(locale);
  const soon = await showsNextVersion();
  return (
    <div className="b-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(homeJsonLd(locale)) }}
      />

      <SkipLink t={t} />
      <SiteHeader t={t} locale={locale} />

      <main id="conteudo" tabIndex={-1} className="b-main">
        <BarsLayer key={locale} copy={barsCopy(t)} media={films} />
        <Hero t={t} locale={locale} />
        <How t={t} locale={locale} />
        <Film t={t} locale={locale} soon={soon} />
        <Drop t={t} />
        <Brb t={t} />
        <Chat t={t} />
        <GameChat t={t} soon={soon} />
        <Look t={t} locale={locale} soon={soon} />
        <Phone t={t} />
        <Upright t={t} />
        <Recap t={t} locale={locale} soon={soon} />
        <Platforms t={t} locale={locale} />
        <Price t={t} soon={soon} />
        <Faq t={t} locale={locale} />
        <FinalCta t={t} locale={locale} />
      </main>

      <SiteFooter t={t} locale={locale} />
    </div>
  );
}
