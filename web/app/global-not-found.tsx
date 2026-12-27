import type { Metadata } from "next";
import { LocaleLink } from "./_components/locale-switch";
import { siteUrl } from "../lib/site";
import { BrandMark } from "./_components/brand-mark";
import { fontVars } from "./fonts";
import { downloadButton } from "./_components/ui";
import "./globals.css";

// Multiple root layouts require a standalone document for unmatched routes; it has no locale, so it speaks all of them.

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title:
    "Page not found · Página não encontrada · Página no encontrada | Corneta",
  robots: { index: false, follow: true },
};

const TITLE =
  "text-[clamp(2.6rem,11vw,6.4rem)] leading-[0.92] tracking-[-0.03em] lg:text-[min(4.9vw,6.4rem)] " +
  "[&>span]:block [&>span]:w-max [&>span]:max-w-full [&>span]:bg-ink [&>span]:px-[0.14em] [&>span]:pt-[0.04em] [&>span]:pb-[0.14em]";
const TEXT = "w-max max-w-full bg-ink px-[1.1em] py-3 text-lg text-cream";

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVars}>
      <body>
        <main className="flex min-h-svh flex-col bg-(image:--bars)">
          <div className="flex min-h-16 items-center bg-paper px-[clamp(16px,2.8vw,48px)]">
            <BrandMark />
          </div>
          <div className="my-auto grid grid-cols-1 gap-x-8 gap-y-14 px-[clamp(16px,2.8vw,48px)] py-12 lg:grid-cols-3">
            <section className="flex flex-col items-start">
              <h1 className={TITLE}>
                <span className="text-cream">This page</span>
                <span className="text-brass">is off the air.</span>
              </h1>
              <p className={TEXT}>
                The address may be wrong, or the page has moved.
              </p>
              <LocaleLink className={downloadButton} href="/en" hrefLang="en">
                Go to the home page
              </LocaleLink>
            </section>
            <section lang="pt-BR" className="flex flex-col items-start">
              <h2 className={TITLE}>
                <span className="text-cream">Esta página</span>
                <span className="text-brass">saiu do ar.</span>
              </h2>
              <p className={TEXT}>
                O endereço pode estar errado, ou a página mudou de lugar.
              </p>
              <LocaleLink
                className={downloadButton}
                href="/pt-BR"
                hrefLang="pt-BR"
              >
                Ir para o início
              </LocaleLink>
            </section>
            <section lang="es" className="flex flex-col items-start">
              <h2 className={TITLE}>
                <span className="text-cream">Esta página</span>
                <span className="text-brass">salió del aire.</span>
              </h2>
              <p className={TEXT}>
                La dirección puede estar mal, o la página cambió de lugar.
              </p>
              <LocaleLink className={downloadButton} href="/es" hrefLang="es">
                Ir al inicio
              </LocaleLink>
            </section>
          </div>
        </main>
      </body>
    </html>
  );
}
