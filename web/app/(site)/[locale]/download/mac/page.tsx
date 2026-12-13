import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandMark } from "@/app/_components/brand-mark";
import { DownloadIcon } from "@/app/_components/icons";
import { downloadButton, Shell } from "@/app/_components/ui";
import {
  MAC_ARM_DOWNLOAD_PATH,
  MAC_INTEL_DOWNLOAD_PATH,
  RELEASES_URL,
} from "@/lib/download";
import { isLocale, localePath, translator } from "@/lib/i18n";
import { latestMacInstallers } from "@/lib/server/download";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return {
    title: translator(locale)("hero.download.mac"),
    robots: { index: false, follow: true },
  };
}

export default async function MacDownloadPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = translator(locale);
  const installers = await latestMacInstallers();
  const options = [
    {
      chip: "Apple Silicon",
      href: installers?.arm && MAC_ARM_DOWNLOAD_PATH,
      label: t("download.mac.arm"),
    },
    {
      chip: "Intel",
      href: installers?.intel && MAC_INTEL_DOWNLOAD_PATH,
      label: t("download.mac.intel"),
    },
  ];

  return (
    <>
      <Shell as="header" className="py-6">
        <a href={localePath(locale)} aria-label={t("hero.header.brand.aria")}>
          <BrandMark tight />
        </a>
      </Shell>
      <Shell as="main" className="max-w-3xl py-12 sm:py-20">
        <h1 className="text-4xl sm:text-6xl">{t("hero.download.mac")}</h1>
        <p className="mt-4 text-muted">{t("download.mac.requirement")}</p>
        {(installers?.arm || installers?.intel) && (
          <p className="mt-2 text-muted">{t("download.mac.whichMac")}</p>
        )}
        {installers ? (
          <ul className="my-8 grid gap-4 sm:grid-cols-2">
            {options.map(({ chip, href, label }) => (
              <li
                key={chip}
                className="rounded-lg border border-border-soft p-5"
              >
                <h2 className="mb-3 text-xl">{chip}</h2>
                {href ? (
                  <a
                    className={downloadButton}
                    href={href}
                    data-telemetry-cta="mac_download"
                  >
                    {label}
                    <DownloadIcon />
                  </a>
                ) : (
                  <p className="text-muted">{t("download.mac.unavailable")}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="my-8 text-muted">{t("download.mac.retry")}</p>
        )}
        <a
          className="font-bold underline underline-offset-4"
          href={RELEASES_URL}
        >
          {t("download.mac.releases")}
        </a>
      </Shell>
    </>
  );
}
