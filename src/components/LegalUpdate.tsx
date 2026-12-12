import { ArrowRight, ScrollText } from "lucide-react";
import { useT } from "../lib/i18n";
import { LegalAcceptNote } from "./legal";
import { Modal } from "./Modal";
import { SoundWaves } from "./decor";
import { Button } from "./ui";
export default function LegalUpdate({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Modal
      title={t("components.onboarding.legalUpdate.title")}
      onClose={onClose}
      className="max-w-md rounded-xl bg-surface pop"
    >
      <SoundWaves className="pointer-events-none absolute -right-10 -top-10 size-48 text-brass/15" />
      <div className="bg-brass px-6 py-6 text-brass-ink">
        <div className="mb-3 grid size-14 rotate-[-4deg] place-items-center rounded-lg bg-brass-ink text-brass pop">
          <ScrollText className="size-8" />
        </div>
        <h2 className="text-3xl">
          {t("components.onboarding.legalUpdate.title")}
        </h2>
      </div>

      <div className="p-6">
        <p className="text-sm leading-relaxed text-ink-muted">
          {t("components.onboarding.legalUpdate.body")}
        </p>

        <LegalAcceptNote className="mt-4 border-t-2 border-border pt-3" />

        <div className="mt-5 flex justify-end">
          <Button variant="primary" size="lg" onClick={onClose}>
            {t("components.onboarding.legalUpdate.cta")}{" "}
            <ArrowRight className="size-5" />
          </Button>
        </div>
      </div>
    </Modal>
  );
}
