import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandMark } from "@/app/_components/brand-mark";
import { DownloadIcon } from "@/app/_components/icons";
import { downloadButton, Shell } from "@/app/_components/ui";
import { RELEASES_URL } from "@/lib/download";
import { isLocale, localePath, translator } from "@/lib/i18n";
import { latestLinuxInstallers } from "@/lib/server/download";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return {
    title: translator(locale)("hero.download.linux"),
    robots: { index: false, follow: true },
  };
}

export default async function LinuxDownloadPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = translator(locale);
  const installers = await latestLinuxInstallers();
  const available = installers?.some(({ deb, appimage }) => deb || appimage);

  return (
    <>
      <Shell as="header" className="py-6">
        <a href={localePath(locale)} aria-label={t("hero.header.brand.aria")}>
          <BrandMark tight />
        </a>
      </Shell>
      <Shell as="main" className="max-w-3xl py-12 sm:py-20">
        <h1 className="text-4xl sm:text-6xl">{t("hero.download.linux")}</h1>
        {available && (
          <>
            <p className="mt-4 text-muted">{t("download.linux.requirement")}</p>
            <p className="mt-2 text-muted">{t("download.linux.which")}</p>
          </>
        )}
        {installers ? (
          <ul className="my-8 grid gap-4 sm:grid-cols-2">
            {installers.map(({ architecture, deb, appimage }) => (
              <li
                key={architecture}
                className="rounded-lg border border-border-soft p-5"
              >
                <h2 className="mb-3 text-xl">
                  {t(
                    architecture === "x86_64"
                      ? "download.linux.x64"
                      : "download.linux.arm64",
                  )}
                </h2>
                <div className="flex flex-wrap gap-3">
                  {[
                    { href: deb, format: ".deb" },
                    { href: appimage?.url, format: "AppImage" },
                  ].map(
                    ({ href, format }) =>
                      href && (
                        <a
                          key={format}
                          className={downloadButton}
                          href={href}
                          aria-label={
                            t("download.linux.package") +
                            " " +
                            format +
                            " · " +
                            architecture
                          }
                          data-telemetry-cta="linux_download"
                        >
                          {format}
                          <DownloadIcon />
                        </a>
                      ),
                  )}
                  {!deb && !appimage && (
                    <p className="text-muted">
                      {t("download.linux.unavailable")}
                    </p>
                  )}
                </div>
                {appimage && (
                  <details className="mt-4 text-sm text-muted">
                    <summary className="cursor-pointer font-bold">
                      {t("download.linux.appimage.run")}
                    </summary>
                    <p className="mt-2">
                      {t("download.linux.appimage.folder")}
                    </p>
                    <pre className="mt-2 whitespace-pre-wrap break-all">
                      <code>{`chmod +x ./${appimage.filename}\n./${appimage.filename}`}</code>
                    </pre>
                    <p className="mt-3">{t("download.linux.fuse")}</p>
                    <pre className="mt-2 whitespace-pre-wrap break-all">
                      <code>{`APPIMAGE_EXTRACT_AND_RUN=1 ./${appimage.filename}`}</code>
                    </pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="my-8 text-muted">{t("download.linux.retry")}</p>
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
