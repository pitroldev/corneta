import { LocaleSwitch } from "../_components/locale-switch";
import { localePath, type Locale, type T } from "@/lib/i18n";
import Image from "next/image";
import Link from "next/link";
import { faqsFor } from "@/lib/content";
import {
  DOWNLOAD_PATH,
  linuxDownloadPagePath,
  macDownloadPagePath,
  MICROSOFT_STORE_URL,
} from "@/lib/download";
import { LEGAL_CNPJ, LEGAL_OPERATOR, legalHref } from "@/lib/legal";
import { HornDemo } from "../_bars/horn-demo";
import { Lines } from "../_bars/lines";
import { Slots } from "../_bars/slots";
import { BrandMark } from "../_components/brand-mark";
import { DesktopDownloadVariant } from "../_components/desktop-download-variant";
import { DesktopInstallShare } from "../_components/desktop-install-share";
import { Shell } from "../_components/ui";
import { DownloadButton, StoreDownloadButton } from "./hero";

export function Faq({ t, locale }: { t: T; locale: Locale }) {
  return (
    <section id="duvidas" className="b-faq">
      <div className="b-wall b-faq-wall" data-dock="faq">
        <Slots />
      </div>
      <div className="b-faq-title">
        <h2 className="b-h2">
          <Lines
            text={t("closing.faq.title")}
            tones={["cream", "cream", "night"]}
          />
        </h2>
        <p>{t("closing.faq.subtitle")}</p>
      </div>
      <div className="b-questions">
        {faqsFor(t).map(({ question, answer }) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
      <div className="b-faq-end">
        <DownloadButton
          t={t}
          locale={locale}
          ctaId="faq_download"
          label={t("closing.faq.cta")}
        />
        <nav aria-label={t("closing.faq.more")}>
          <span>{t("closing.faq.more")}</span>
          <Link
            className="b-link"
            href={localePath(locale, "/guides")}
            data-telemetry-cta="home_guides"
          >
            {t("knowledge.guides.action")}
          </Link>
          <Link
            className="b-link"
            href={localePath(locale, "/help")}
            data-telemetry-cta="home_help"
          >
            {t("knowledge.help.action")}
          </Link>
        </nav>
      </div>
    </section>
  );
}

export function FinalCta({ t, locale }: { t: T; locale: Locale }) {
  return (
    <section id="download" className="b-final">
      <HornDemo copy={{ keys: t("horn.keys"), play: t("horn.play") }} />
      <div className="b-foot">
        <h2 className="b-h2">{t("closing.cta.title")}</h2>
        <div className="b-gets">
          <DesktopDownloadVariant mac={null} linux={null}>
            <DesktopInstallShare locale={locale} className="b-share" />
          </DesktopDownloadVariant>
          <StoreDownloadButton t={t} storeCtaId="final_store" />
          <DownloadButton
            t={t}
            locale={locale}
            ctaId="final_download"
            label={t("hero.download.installer")}
            secondaryOnWindows
          />
        </div>
        <p>{t("horn.hint")}</p>
      </div>
    </section>
  );
}

const FOOTER_LINK =
  "inline-flex min-h-9 items-center text-[0.9rem] font-[650] text-muted underline-offset-4 transition-colors duration-120 " +
  "hover:text-brass hover:underline [@media(pointer:coarse)]:min-h-11";

const PRODUCT_HUNT_REVIEW_URL =
  "https://www.producthunt.com/products/corneta/reviews/new?utm_source=badge-product_review&utm_medium=badge&utm_source=badge-corneta";

const FOOTER_GROUP_TITLE = "mb-3 text-[0.95rem] font-extrabold text-cream";

export function SiteFooter({ t, locale }: { t: T; locale: Locale }) {
  return (
    <footer className="below-fold bg-ink text-cream [--focus:var(--brass)]">
      <Shell>
        <div className="grid grid-cols-[minmax(240px,0.9fr)_minmax(420px,1.1fr)] gap-x-[clamp(48px,8vw,112px)] gap-y-10 py-10 max-[760px]:grid-cols-1 max-[560px]:py-8">
          <div className="flex flex-col items-start gap-4">
            <BrandMark onInk />
            <p className="max-w-[36ch] text-[0.84rem] leading-[1.6] font-[550] text-faint">
              {t("closing.footer.tagline")}
            </p>
            {/* A local copy of the badge, so footer visits never load anything from Product Hunt. */}
            <a
              className="mt-1 rounded-[10px]"
              href={PRODUCT_HUNT_REVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-telemetry-cta="footer_product_hunt"
            >
              <Image
                src="/images/product-hunt-review.svg"
                width={250}
                height={54}
                alt={t("closing.footer.productHunt")}
                unoptimized
              />
            </a>
          </div>

          <nav
            className="grid grid-cols-3 gap-x-8 gap-y-8 max-[560px]:grid-cols-2"
            aria-label={t("closing.footer.nav.ariaLabel")}
          >
            <div>
              <h2 className={FOOTER_GROUP_TITLE}>
                {t("closing.footer.group.product")}
              </h2>
              <ul className="flex flex-col items-start gap-1" role="list">
                <li>
                  <a
                    className={FOOTER_LINK}
                    href={DOWNLOAD_PATH}
                    data-telemetry-cta="footer_download"
                  >
                    {t("closing.footer.download")}
                  </a>
                </li>
                <li>
                  <a className={FOOTER_LINK} href={macDownloadPagePath(locale)}>
                    {t("hero.download.mac")}
                  </a>
                </li>
                <li>
                  <a
                    className={FOOTER_LINK}
                    href={linuxDownloadPagePath(locale)}
                  >
                    {t("hero.download.linux")}
                  </a>
                </li>
                <li>
                  <a
                    className={FOOTER_LINK}
                    href={MICROSOFT_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-telemetry-cta="footer_store"
                  >
                    {t("closing.footer.link.store")}
                  </a>
                </li>
                <li>
                  <a
                    className={FOOTER_LINK}
                    href="https://github.com/pitroldev/corneta"
                    rel="noreferrer noopener"
                    target="_blank"
                  >
                    {t("closing.footer.link.source")}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h2 className={FOOTER_GROUP_TITLE}>
                {t("closing.footer.group.content")}
              </h2>
              <ul className="flex flex-col items-start gap-1" role="list">
                <li>
                  <Link
                    className={FOOTER_LINK}
                    href={localePath(locale, "/guides")}
                    data-telemetry-cta="footer_guides"
                  >
                    {t("closing.footer.link.guides")}
                  </Link>
                </li>
                <li>
                  <Link
                    className={FOOTER_LINK}
                    href={localePath(locale, "/help")}
                    data-telemetry-cta="footer_help"
                  >
                    {t("closing.footer.link.help")}
                  </Link>
                </li>
                <li>
                  <Link
                    className={FOOTER_LINK}
                    href={localePath(locale, "/search")}
                  >
                    {t("hero.nav.search")}
                  </Link>
                </li>
                <li>
                  <LocaleSwitch current={locale} label={t("hero.nav.lang")} />
                </li>
              </ul>
            </div>

            <div className="max-[560px]:col-span-2">
              <h2 className={FOOTER_GROUP_TITLE}>
                {t("closing.footer.group.legal")}
              </h2>
              <ul
                className="flex flex-col items-start gap-1 max-[560px]:flex-row max-[560px]:flex-wrap max-[560px]:gap-x-8"
                role="list"
              >
                <li>
                  <Link
                    className={FOOTER_LINK}
                    href={legalHref(locale, "privacy")}
                  >
                    {t("closing.footer.link.privacy")}
                  </Link>
                </li>
                <li>
                  <Link
                    className={FOOTER_LINK}
                    href={legalHref(locale, "terms")}
                  >
                    {t("closing.footer.link.terms")}
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="border-t border-line-on-dark py-4 text-[0.8rem] leading-relaxed font-[550] text-faint">
          {LEGAL_OPERATOR} ·{" "}
          <span className="whitespace-nowrap">CNPJ {LEGAL_CNPJ}</span>
        </div>
      </Shell>
    </footer>
  );
}
