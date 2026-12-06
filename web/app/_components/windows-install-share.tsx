import { localePath, translator, type Locale } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { ShareInstallLink } from "./share-install-link";

export function WindowsInstallShare({
  locale,
  className,
}: {
  locale: Locale;
  className?: string;
}) {
  const t = translator(locale);

  return (
    <ShareInstallLink
      href={new URL(`${localePath(locale)}#desktop-downloads`, siteUrl).href}
      copy={{
        share: t("hero.shareInstall.share"),
        copied: t("hero.shareInstall.copied"),
        manual: t("hero.shareInstall.manual"),
        link: t("hero.shareInstall.link"),
      }}
      className={className}
    />
  );
}
