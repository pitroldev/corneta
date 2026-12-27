import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DownloadIcon } from "@/app/_components/icons";
import { downloadButton } from "@/app/_components/ui";
import {
  MAC_ARM_DOWNLOAD_PATH,
  MAC_INTEL_DOWNLOAD_PATH,
  RELEASES_URL,
} from "@/lib/download";
import { isLocale, translator } from "@/lib/i18n";
import { latestMacInstallers } from "@/lib/server/download";
import { DownloadShell } from "../shell";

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
    <DownloadShell locale={locale} title={t("hero.download.mac")}>
      <p className="mt-5 text-lg text-ink-muted">
        {t("download.mac.requirement")}
      </p>
      {(installers?.arm || installers?.intel) && (
        <p className="mt-2 max-w-[68ch] text-lg text-ink-muted">
          {t("download.mac.whichMac")}
        </p>
      )}
      {installers ? (
        <ul className="my-8 grid gap-2 md:grid-cols-2">
          {options.map(({ chip, href, label }) => (
            <li
              key={chip}
              className="bg-ink p-6 text-cream [--focus:var(--brass)]"
            >
              <h2 className="mb-5 text-3xl">{chip}</h2>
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
        <p className="my-8 text-lg text-ink-muted">{t("download.mac.retry")}</p>
      )}
      <a
        className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4"
        href={RELEASES_URL}
      >
        {t("download.mac.releases")}
      </a>
    </DownloadShell>
  );
}
