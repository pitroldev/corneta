import { preload } from "react-dom";
import { localePath, type T, type Locale } from "@/lib/i18n";
import {
  DOWNLOAD_PATH,
  linuxDownloadPagePath,
  macDownloadPagePath,
  MICROSOFT_STORE_URL,
} from "@/lib/download";
import { barNames } from "@/lib/live-copy";
import { films } from "@/lib/lp-media";
import type { SiteCtaId } from "@/lib/telemetry-schema";
import { Breaks } from "../_bars/lines";
import { MotionButton } from "../_bars/motion-button";
import { Slots } from "../_bars/slots";
import { BrandMark } from "../_components/brand-mark";
import { DesktopDownloadVariant } from "../_components/desktop-download-variant";
import { DesktopInstallShare } from "../_components/desktop-install-share";
import { ArrowIcon, WindowsIcon } from "../_components/icons";
import { LocaleSwitch } from "../_components/locale-switch";
import { SiteNav } from "../_components/site-nav";

export function DownloadButton({
  t,
  locale,
  ctaId,
  secondaryOnWindows = false,
  label,
  className = "b-cta",
}: {
  t: T;
  locale: Locale;
  ctaId: SiteCtaId;
  /** The Microsoft Store button comes first there. */
  secondaryOnWindows?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <DesktopDownloadVariant
      mac={
        <a className={className} href={macDownloadPagePath(locale)}>
          <span>{t("hero.download.mac")}</span>
          <ArrowIcon />
        </a>
      }
      linux={
        <a className={className} href={linuxDownloadPagePath(locale)}>
          <span>{t("hero.download.linux")}</span>
          <ArrowIcon />
        </a>
      }
    >
      <a
        className={secondaryOnWindows ? "b-link" : className}
        href={DOWNLOAD_PATH}
        data-telemetry-cta={ctaId}
      >
        {!secondaryOnWindows && <WindowsIcon />}
        <span>{label}</span>
      </a>
    </DesktopDownloadVariant>
  );
}

export function StoreDownloadButton({
  t,
  storeCtaId,
}: {
  t: T;
  storeCtaId: SiteCtaId;
}) {
  return (
    <DesktopDownloadVariant mac={null} linux={null}>
      <a
        className="b-cta b-store"
        href={MICROSOFT_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-telemetry-cta={storeCtaId}
      >
        <WindowsIcon />
        <span>{t("hero.download.store")}</span>
      </a>
    </DesktopDownloadVariant>
  );
}

export function SkipLink({ t }: { t: T }) {
  return (
    <a className="b-skip" href="#conteudo">
      {t("hero.skiplink.label")}
    </a>
  );
}

export function SiteHeader({ t, locale }: { t: T; locale: Locale }) {
  const motion = {
    pause: t("hero.motion.pause"),
    resume: t("hero.motion.resume"),
  };
  return (
    <header className="b-header">
      <div>
        <a href="#topo" aria-label={t("hero.header.brand.aria")}>
          <BrandMark />
        </a>
        <SiteNav
          copy={{
            aria: t("hero.nav.aria"),
            menu: t("hero.nav.menu"),
            items: [
              { href: "#como-funciona", label: t("hero.nav.how") },
              { href: "#recursos", label: t("hero.nav.features") },
              { href: "#plataformas", label: t("hero.nav.platforms") },
              {
                href: localePath(locale, "/guides"),
                label: t("hero.nav.guides"),
                ctaId: "nav_guides",
              },
              {
                href: localePath(locale, "/help"),
                label: t("hero.nav.help"),
                ctaId: "nav_help",
              },
              {
                href: localePath(locale, "/search"),
                label: t("hero.nav.search"),
              },
            ],
          }}
          locale={<LocaleSwitch current={locale} label={t("hero.nav.lang")} />}
          motion={<MotionButton copy={motion} worded />}
        />
        <MotionButton copy={motion} />
        <DownloadButton
          t={t}
          locale={locale}
          ctaId="header_download"
          label={t("hero.header.download")}
          className="b-get b-fine"
        />
        {/* A phone cannot run the installer, so there it leads to the link for the PC. */}
        <a className="b-get b-coarse" href="#desktop-downloads">
          {t("hero.header.download")}
        </a>
      </div>
    </header>
  );
}

export function Hero({ t, locale }: { t: T; locale: Locale }) {
  preload(films.caio.still, { as: "image", fetchPriority: "high" });
  const macDownload = (
    <a className="b-link" href={macDownloadPagePath(locale)}>
      {t("hero.get.mac")}
    </a>
  );
  const linuxDownload = (
    <a className="b-link" href={linuxDownloadPagePath(locale)}>
      {t("hero.get.linux")}
    </a>
  );
  const windowsDownload = (
    <a
      className="b-link"
      href={DOWNLOAD_PATH}
      data-telemetry-cta="hero_download"
    >
      {t("hero.get.windows")}
    </a>
  );

  return (
    <section id="topo" className="b-hero">
      <div className="b-hero-copy">
        <h1>
          <Breaks text={t("hero.title")} /> <span>{t("hero.title.free")}</span>
        </h1>
        <p>{t("hero.pitch")}</p>
        <div id="desktop-downloads" className="b-gets">
          <DesktopDownloadVariant mac={null} linux={null}>
            <DesktopInstallShare locale={locale} className="b-share" />
          </DesktopDownloadVariant>
          <StoreDownloadButton t={t} storeCtaId="hero_store" />
          <DownloadButton
            t={t}
            locale={locale}
            ctaId="hero_download"
            label={t("hero.get.installer")}
            secondaryOnWindows
          />
          <DesktopDownloadVariant
            mac={
              <>
                {windowsDownload}
                {linuxDownload}
              </>
            }
            linux={
              <>
                {windowsDownload}
                {macDownload}
              </>
            }
          >
            {macDownload}
            {linuxDownload}
          </DesktopDownloadVariant>
          <a
            className="b-link"
            href="https://github.com/pitroldev/corneta"
            target="_blank"
            rel="noreferrer noopener"
          >
            {t("hero.trust.opensource")}
          </a>
        </div>
        <small>{t("hero.cta.footnote")}</small>
      </div>
      <div
        className="b-stair"
        data-dock="hero"
        data-face="live"
        data-pic="caio"
        data-cap=""
        data-pill="live"
      >
        <div data-frame="" />
        <Slots names={barNames(t)} />
      </div>
      <p className="b-illustrative">{t("hero.simulation")}</p>
    </section>
  );
}
