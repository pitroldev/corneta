import {
  Download,
  ExternalLink,
  FileText,
  RotateCcw,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Modal } from "../../../components/Modal";
import { Button, Card, CopyField } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useI18n, useT } from "../../../lib/i18n";
import { legalUrl } from "../../../lib/legal";
import { useStore } from "../../../lib/store";
import {
  addStep,
  regenerateTelemetryId,
  setTelemetryConsent,
  useTelemetry,
} from "../../../lib/telemetry";
import {
  telemetryConsentChange,
  telemetryPurposeActive,
} from "../../../lib/telemetry-schema";
import { toast } from "../../../lib/toast";
import { useConfirm } from "../../../lib/useConfirm";
import { cn, openExternal } from "../../../lib/utils";
import {
  SettingFold,
  SettingNote,
  SettingRow,
  SettingToggle,
} from "../SettingPrimitives";

export function DataTopic({ unfolded }: { unfolded: boolean }) {
  return (
    <>
      <Backup />
      <Consent />
      <Diagnostics />
      <Sent unfolded={unfolded} />
    </>
  );
}

function Backup() {
  const t = useT();
  const load = useStore((s) => s.load);
  const [confirming, setConfirming] = useState(false);
  const onExport = async () => {
    try {
      if (await api.exportConfig())
        toast.success(t("settings.toast.export.ok"));
    } catch (e) {
      toast.error(t("settings.toast.export.error", { error: String(e) }));
    }
  };
  const onImport = async () => {
    setConfirming(false);
    try {
      if (await api.importConfig()) {
        await load(t);
        toast.success(t("settings.toast.import.ok"));
      }
    } catch (e) {
      toast.error(t("settings.toast.import.error", { error: String(e) }));
    }
  };
  return (
    <SettingRow
      id="data.backup"
      title={t("settings.data.backup.title")}
      desc={t("settings.data.backup.desc")}
    >
      <div className="flex shrink-0 gap-2">
        <Button size="sm" onClick={() => void onExport()}>
          <Download className="size-4" aria-hidden />
          {t("settings.data.backup.export")}
        </Button>
        <Button
          size="sm"
          aria-haspopup="dialog"
          onClick={() => setConfirming(true)}
        >
          <Upload className="size-4" aria-hidden />
          {t("settings.data.backup.import")}
        </Button>
      </div>
      {confirming && (
        <Modal
          title={t("settings.data.backup.import.confirm")}
          onClose={() => setConfirming(false)}
          className="max-w-md"
        >
          <Card>
            <h2 aria-hidden="true" className="text-lg font-bold">
              {t("settings.data.backup.import.confirm")}
            </h2>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button onClick={() => setConfirming(false)}>
                {t("settings.data.backup.import.cancel")}
              </Button>
              <Button variant="danger" onClick={() => void onImport()}>
                {t("settings.data.backup.import.choose")}
              </Button>
            </div>
          </Card>
        </Modal>
      )}
    </SettingRow>
  );
}

function Consent() {
  const t = useT();
  const telemetry = useTelemetry();
  if (!telemetry.ready || !telemetry.available)
    return (
      <SettingNote
        className={cn("py-4 text-[13px]", telemetry.ready && "text-warn")}
      >
        {t(
          telemetry.ready
            ? "settings.telemetry.unavailable"
            : "settings.telemetry.loading",
        )}
      </SettingNote>
    );
  const change = async (which: "usage" | "crashReports", enabled: boolean) => {
    try {
      await setTelemetryConsent(
        telemetryConsentChange(telemetry.status, which, enabled),
      );
      toast.success(t("settings.telemetry.saved"));
    } catch {
      toast.error(t("settings.telemetry.saveError"));
    }
  };
  return (
    <>
      <SettingToggle
        id="data.crashes"
        title={t("settings.data.crashes.title")}
        desc={t("settings.data.crashes.desc")}
        checked={telemetryPurposeActive(
          telemetry.status.crashReports,
          "crashReports",
        )}
        disabled={telemetry.saving}
        onChange={(on) => void change("crashReports", on)}
      />
      <SettingToggle
        id="data.usage"
        title={t("settings.data.usage.title")}
        desc={t("settings.data.usage.desc")}
        checked={telemetryPurposeActive(telemetry.status.usage, "usage")}
        disabled={telemetry.saving}
        onChange={(on) => void change("usage", on)}
      />
    </>
  );
}

function Diagnostics() {
  const t = useT();
  const onExport = async () => {
    addStep("diagnostics_export_requested");
    try {
      await api.exportDiagnostics();
    } catch {
      toast.error(t("settings.data.logs.export.error"));
    }
  };
  return (
    <SettingRow
      id="logs"
      title={t("settings.data.logs.title")}
      desc={t("settings.data.logs.desc")}
      below={
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void onExport()}>
            <Download className="size-4" aria-hidden />
            {t("settings.data.logs.export")}
          </Button>
          <Button size="sm" onClick={() => void api.openLogsDir()}>
            <FileText className="size-4" aria-hidden />
            {t("settings.data.logs.open")}
          </Button>
        </div>
      }
    />
  );
}

/** What telemetry sends, the ID it goes under and how to have it deleted. */
function Sent({ unfolded }: { unfolded: boolean }) {
  const { t, locale } = useI18n();
  const telemetry = useTelemetry();
  if (!telemetry.ready || !telemetry.available) return null;
  const { installationId } = telemetry.status;
  const openPolicy = () => void openExternal(legalUrl(locale, "privacy"));
  return (
    <SettingFold
      title={t("settings.data.sent.title")}
      desc={t("settings.data.sent.sub")}
      startOpen={unfolded}
    >
      <div
        id="data.sent"
        data-setting-row
        tabIndex={-1}
        className="flex flex-col items-start gap-3 pb-3 text-[13px] leading-relaxed text-ink-muted outline-none"
      >
        <p>{t("settings.telemetry.explainer")}</p>
        {!telemetry.configured && (
          <p className="font-semibold text-warn">
            {t("settings.telemetry.buildDisabled")}
          </p>
        )}
        <Button size="sm" onClick={openPolicy}>
          {t("settings.telemetry.privacy")}
          <ExternalLink className="size-3.5" aria-hidden />
        </Button>
        {installationId ? (
          <CopyField
            stacked
            label={t("settings.telemetry.id")}
            value={installationId}
            mono
            className="w-full"
          />
        ) : (
          <p>{t("settings.telemetry.id.pending")}</p>
        )}
        {installationId && <Deletion onPolicy={openPolicy} />}
      </div>
    </SettingFold>
  );
}

/** Only with both choices off, so nothing new is sent under an ID that is going away. */
function Deletion({ onPolicy }: { onPolicy: () => void }) {
  const t = useT();
  const telemetry = useTelemetry();
  const step = useConfirm(4000);
  if (
    telemetryPurposeActive(telemetry.status.usage, "usage") ||
    telemetryPurposeActive(telemetry.status.crashReports, "crashReports")
  )
    return null;
  const regenerate = async () => {
    if (!step.confirm()) return;
    try {
      await regenerateTelemetryId();
      toast.success(t("settings.telemetry.regenerate.ok"));
    } catch {
      toast.error(t("settings.telemetry.regenerate.error"));
    }
  };
  return (
    <>
      <p>{t("settings.telemetry.deletion.desc")}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onPolicy}>
          {t("settings.telemetry.deletion.cta")}
        </Button>
        <Button
          size="sm"
          variant={step.armed ? "danger" : "subtle"}
          disabled={telemetry.saving}
          onClick={() => void regenerate()}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          {step.armed
            ? t("settings.telemetry.regenerate.confirm")
            : t("settings.telemetry.regenerate.cta")}
        </Button>
      </div>
    </>
  );
}
