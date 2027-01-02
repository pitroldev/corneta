import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cameraCopy } from "@/lib/camera/copy";
import { isLocale } from "@/lib/i18n";
import { TITLE_TEMPLATE } from "@/lib/page-title";
import { PhoneCamera } from "./phone-camera";

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { title, description } = cameraCopy(locale);
  return {
    title: TITLE_TEMPLATE.replace("%s", title),
    description,
    robots: { index: false, follow: false },
    // On the home screen it must open here, with its link, and not at the start of the site.
    manifest: null,
  };
}

export default async function CameraPage({ params }: Params) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <PhoneCamera copy={cameraCopy(locale)} />;
}
