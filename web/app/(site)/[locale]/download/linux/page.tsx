import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DownloadIcon } from "@/app/_components/icons";
import { downloadButton } from "@/app/_components/ui";
import { RELEASES_URL } from "@/lib/download";
import { isLocale, translator } from "@/lib/i18n";
import { latestLinuxInstallers } from "@/lib/server/download";
import { DownloadShell } from "../shell";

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
    <DownloadShell locale={locale} title={t("hero.download.linux")}>
      {available && (
        <>
          <p className="mt-5 text-lg text-ink-muted">
            {t("download.linux.requirement")}
          </p>
          <p className="mt-2 max-w-[68ch] text-lg text-ink-muted">
            {t("download.linux.which")}
          </p>
        </>
      )}
      {installers ? (
        <ul className="my-8 grid gap-2 md:grid-cols-2">
          {installers.map(({ architecture, deb, appimage }) => (
            <li
              key={architecture}
              className="bg-ink p-6 text-cream [--focus:var(--brass)]"
            >
              <h2 className="mb-5 text-3xl">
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
                  <p className="mt-2">{t("download.linux.appimage.folder")}</p>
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
        <p className="my-8 text-lg text-ink-muted">
          {t("download.linux.retry")}
        </p>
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
