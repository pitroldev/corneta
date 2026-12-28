import { useEffect, useState } from "react";
import { Activity, Bug, ShieldCheck } from "lucide-react";
import { acceptedCurrent, legalUrl } from "../lib/legal";
import { useI18n } from "../lib/i18n";
import {
  setTelemetryConsent,
  TELEMETRY_DECISION_READY_EVENT,
  useTelemetry,
} from "../lib/telemetry";
import {
  needsTelemetryDecision,
  telemetryConsentDraft,
} from "../lib/telemetry-schema";
import { toast } from "../lib/toast";
import { LegalLink } from "./legal";
import { Modal } from "./Modal";
import { Button, Toggle } from "./ui";

export function TelemetryConsentNotice() {
  const { t, locale } = useI18n();
  const telemetry = useTelemetry();
  const [legalReady, setLegalReady] = useState(acceptedCurrent);
  const [deferred, setDeferred] = useState(false);
  const [draft, setDraft] = useState(() =>
    telemetryConsentDraft(telemetry.status),
  );

  useEffect(() => {
    const ready = () => setLegalReady(true);
    window.addEventListener(TELEMETRY_DECISION_READY_EVENT, ready);
    return () =>
      window.removeEventListener(TELEMETRY_DECISION_READY_EVENT, ready);
  }, []);

  useEffect(() => {
    setDraft(telemetryConsentDraft(telemetry.status));
  }, [telemetry.status]);

  if (
    !telemetry.ready ||
    !telemetry.available ||
    !legalReady ||
    deferred ||
    !needsTelemetryDecision(telemetry.status)
  )
    return null;

  const defer = () => setDeferred(true);

  const save = async (withoutSending = false) => {
    try {
      await setTelemetryConsent({
        usage: withoutSending || !draft.usage ? "disabled" : "enabled",
        crashReports:
          withoutSending || !draft.crashReports ? "disabled" : "enabled",
      });
      toast.success(t("components.telemetry.notice.saved"));
    } catch {
      toast.error(t("components.telemetry.notice.error"));
    }
  };

  return (
    <Modal
      title={t("components.telemetry.notice.title")}
      onClose={defer}
      className="max-w-lg rounded-xl bg-surface pop"
    >
      <div className="border-b-2 border-brass/40 bg-brass px-6 py-6 text-brass-ink">
        <div className="mb-3 grid size-12 -rotate-3 place-items-center rounded-lg bg-brass-ink text-brass pop-sm">
          <ShieldCheck className="size-7" strokeWidth={2.5} />
        </div>
        <h2 className="text-3xl">{t("components.telemetry.notice.title")}</h2>
        <p className="mt-1 text-sm font-semibold opacity-80">
          {t("components.telemetry.notice.subtitle")}
        </p>
      </div>

      <div className="p-6">
        <div className="space-y-2">
          <ConsentChoice
            icon={Activity}
            title={t("components.telemetry.usage.title")}
            body={t("components.telemetry.usage.body")}
            checked={draft.usage}
            onChange={(usage) => setDraft((current) => ({ ...current, usage }))}
          />
          <ConsentChoice
            icon={Bug}
            title={t("components.telemetry.crashes.title")}
            body={t("components.telemetry.crashes.body")}
            checked={draft.crashReports}
            onChange={(crashReports) =>
              setDraft((current) => ({ ...current, crashReports }))
            }
          />
        </div>

        <details className="mt-4 rounded-md border-2 border-border bg-surface-2 p-3 text-xs text-ink-muted">
          <summary className="cursor-pointer font-bold text-ink">
            {t("components.telemetry.notice.details")}
          </summary>
          <p className="mt-2 leading-relaxed">
            {t("components.telemetry.notice.allowed")}
          </p>
          <p className="mt-2 leading-relaxed text-bad">
            {t("components.telemetry.notice.forbidden")}
          </p>
        </details>

        <p className="mt-3 text-xs leading-relaxed text-ink-faint">
          {t("components.telemetry.notice.privacy")}{" "}
          <LegalLink href={legalUrl(locale, "privacy")}>
            {t("components.telemetry.notice.privacyLink")}
          </LegalLink>
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={() => void save(true)}
            disabled={telemetry.saving}
          >
            {t("components.telemetry.notice.none")}
          </Button>
          <Button
            variant="outline"
            onClick={() => void save(false)}
            disabled={telemetry.saving}
            loading={telemetry.saving}
          >
            {t("components.telemetry.notice.save")}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ConsentChoice({
  icon: Icon,
  title,
  body,
  checked,
  onChange,
}: {
  icon: typeof Activity;
  title: string;
  body: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border-2 border-border bg-surface-2 p-3.5">
      <Icon className="mt-0.5 size-5 shrink-0 text-brass" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="font-display text-sm font-extrabold">{title}</div>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{body}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}
