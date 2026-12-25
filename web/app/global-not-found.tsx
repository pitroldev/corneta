import type { Metadata } from "next";
import { LocaleLink } from "./_components/locale-switch";
import { siteUrl } from "../lib/site";
import { BrandMark } from "./_components/brand-mark";
import { SoundWaves } from "./_components/decor";
import { fontVars } from "./fonts";
import {
  downloadButton,
  heroWaves,
  Shell,
  Slab,
  Sticker,
} from "./_components/ui";
import "./globals.css";

// Multiple root layouts require a standalone document for unmatched routes; it has no locale, so it speaks all of them.

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title:
    "Page not found · Página não encontrada · Página no encontrada | Corneta",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVars}>
      <body>
        <main className="relative grid min-h-screen place-items-center overflow-hidden py-[60px]">
          <SoundWaves className={heroWaves} />
          <Shell className="flex max-w-[620px] flex-col items-start">
            <BrandMark />
            <Sticker tone="tomato" className="mt-[42px] mb-[18px]">
              <span lang="pt-BR">Erro 404</span>
            </Sticker>
            <h1 className="text-[clamp(2.6rem,8vw,4.4rem)] leading-[0.95] tracking-[-0.035em] [&>span]:block">
              <span>This page</span>
              <span>
                <Slab>went off the air.</Slab>
              </span>
            </h1>
            <p className="my-[26px] mb-8 max-w-[46ch] text-[1.02rem] leading-[1.62] font-medium text-muted">
              The main stream is still on. Head back to the start and try
              another path.
              <span lang="pt-BR" className="mt-3 block">
                Essa página saiu do ar, mas a transmissão principal continua
                firme. Volte para o início e tente outro caminho.
              </span>
              <span lang="es" className="mt-3 block">
                Esta página salió del aire, pero la transmisión principal sigue
                firme. Vuelve al inicio y prueba otro camino.
              </span>
            </p>
            <LocaleLink className={downloadButton} href="/en" hrefLang="en">
              Back to home
            </LocaleLink>
            <LocaleLink
              hrefLang="pt-BR"
              lang="pt-BR"
              href="/pt-BR"
              className="mt-5 font-bold text-cream underline decoration-brass decoration-[3px] underline-offset-4"
            >
              Voltar ao início em português
            </LocaleLink>
            <LocaleLink
              hrefLang="es"
              lang="es"
              href="/es"
              className="mt-4 font-bold text-cream underline decoration-brass decoration-[3px] underline-offset-4"
            >
              Volver al inicio en español
            </LocaleLink>
          </Shell>
        </main>
      </body>
    </html>
  );
}
