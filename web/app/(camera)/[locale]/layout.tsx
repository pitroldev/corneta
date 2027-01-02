import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, LOCALES } from "@/lib/i18n";
import { fontVars } from "../../fonts";
import "../../globals.css";
import "./camera.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#17110a",
  colorScheme: "dark",
};

/** A tool for the phone, without the chrome of the site around it. */
export default async function CameraLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} className={`${fontVars} bg-ink`}>
      <body className="bg-ink text-cream [--focus:var(--brass)]">
        {children}
      </body>
    </html>
  );
}
