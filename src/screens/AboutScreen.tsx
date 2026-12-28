import type { ComponentType } from "react";
import { ListChecks, MessageCircleQuestion, Rocket } from "lucide-react";
import { LegalLink } from "../components/legal";
import { Button, SectionTitle } from "../components/ui";
import { useI18n } from "../lib/i18n";
import { LEGAL_SITE, legalUrl } from "../lib/legal";
import { useStore } from "../lib/store";
import { PROJECT_URL } from "../lib/tellUs";
import { openExternal } from "../lib/utils";
import { TellUs } from "./about/TellUs";
import { VersionLine } from "./about/VersionLine";

export function AboutScreen() {
  const { t, locale } = useI18n();
  const replayTour = useStore((s) => s.replayTour);
  return (
    <div className="mx-auto max-w-3xl">
      <SectionTitle title={t("about.title")} right={<VersionLine />} />
      <TellUs />
      <ul className="mt-5 divide-y divide-border-soft rounded-lg bg-surface">
        <Row
          icon={MessageCircleQuestion}
          title={t("about.questions.title")}
          sub={t("about.questions.sub")}
          action={t("about.questions.open")}
          onClick={() => void openExternal(`${LEGAL_SITE}/${locale}#duvidas`)}
        />
        <Row
          icon={Rocket}
          title={t("about.setup.title")}
          sub={t("about.setup.sub")}
          action={t("about.setup.redo")}
          onClick={replayTour}
        />
        <Row
          icon={ListChecks}
          title={t("about.changes.title")}
          sub={t("about.changes.sub")}
          action={t("about.changes.see")}
          onClick={() => void openExternal(`${PROJECT_URL}/releases`)}
        />
      </ul>
      <p className="mt-7 text-center text-sm text-ink-muted">
        {t("about.free")}
      </p>
      <nav
        aria-label={t("about.links")}
        className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm"
      >
        <LegalLink href={LEGAL_SITE}>corneta.live</LegalLink>
        <LegalLink href={PROJECT_URL}>{t("about.code")}</LegalLink>
        <LegalLink href={legalUrl(locale, "terms")}>
          {t("about.terms")}
        </LegalLink>
        <LegalLink href={legalUrl(locale, "privacy")}>
          {t("about.privacy")}
        </LegalLink>
        <LegalLink href="https://pitrol.dev">pitrol.dev</LegalLink>
        <LegalLink href="https://www.linkedin.com/in/petrocardoso/">
          LinkedIn
        </LegalLink>
      </nav>
    </div>
  );
}

function Row({
  icon: Icon,
  title,
  sub,
  action,
  onClick,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  sub: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <li className="flex min-h-[76px] items-center gap-4 px-5 py-3">
      <Icon className="size-[22px] shrink-0 text-brass" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[17px] font-bold leading-tight">
          {title}
        </span>
        <span className="mt-0.5 block text-sm text-ink-muted">{sub}</span>
      </span>
      <Button aria-label={`${action}: ${title}`} onClick={onClick}>
        {action}
      </Button>
    </li>
  );
}
