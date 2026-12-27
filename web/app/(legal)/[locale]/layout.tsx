import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, LOCALES } from "@/lib/i18n";
import { legalUi } from "@/lib/legal-ui";
import { TITLE_TEMPLATE } from "@/lib/page-title";
import { siteUrl } from "@/lib/site";
import { fontVars } from "../../fonts";
import { LegalHeader } from "./legal/_components/legal-chrome";
import "../../globals.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: "Corneta", template: TITLE_TEMPLATE },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff3da",
  colorScheme: "light",
};

export default async function LegalLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ui = legalUi(locale);

  return (
    <html lang={locale} className={fontVars}>
      <body>
        <div className="min-h-screen bg-paper-raised">
          <a
            className="fixed top-3 left-3 z-100 -translate-y-[180%] bg-ink px-[18px] py-[14px] font-extrabold text-cream focus:translate-y-0"
            href="#documento"
          >
            {ui.skipToDocument}
          </a>
          <LegalHeader locale={locale} />
          <main id="documento" tabIndex={-1}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
