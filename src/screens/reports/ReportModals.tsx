import { OptionCheck } from "../../components/OptionCheck";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Braces, FileText, Table2, X } from "lucide-react";
import { Modal } from "../../components/Modal";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import type { DownloadFormat } from "../../lib/export/selected";
import type { useReportDetailData } from "./useReportDetailData";
import { fileStamp, useI18n, type Fmt, type I18n } from "../../lib/i18n";
import { PLATFORMS } from "../../lib/platforms";
import { drawRecap, type RecapData, type RecapStat } from "../../lib/recap";
import type { ReportAnalysis } from "../../lib/report";
import { toast } from "../../lib/toast";
import type { SessionData } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import { PosterModal } from "./PosterModal";

function buildRecap(
  data: SessionData,
  analysis: ReportAnalysis,
  t: I18n["t"],
  fmt: Fmt,
): RecapData {
  const platforms = data.meta.platforms.map((platform) => ({
    name: platform.name,
    color:
      PLATFORMS[platform.platformId as keyof typeof PLATFORMS]?.color ??
      "#ffb323",
  }));
  const followers = analysis.byChannel.followersGained ?? 0;
  const big: RecapStat[] = [];
  if (analysis.viewers.hasData)
    big.push({
      label: t("reports.recap.stat.peakViewers"),
      value: fmt.num(analysis.viewers.peak),
    });
  if (analysis.chat.hasData)
    big.push({
      label: t("reports.recap.stat.messages"),
      value: fmt.num(analysis.chat.total),
    });

  const small: RecapStat[] = [];
  if (big.length > 0)
    small.push({
      label: t("reports.recap.stat.onAir"),
      value: fmt.dur(data.meta.durationSec),
    });
  if (analysis.viewers.hasData)
    small.push({
      label: t("reports.recap.stat.avg"),
      value: fmt.num(analysis.viewers.avg),
    });
  if (followers > 0)
    small.push({
      label: t("reports.recap.stat.newFollowers"),
      value: fmt.num(followers),
    });
  if (analysis.alerts.subs > 0)
    small.push({
      label: t("reports.recap.stat.subs"),
      value: String(analysis.alerts.subs),
    });
  if (analysis.alerts.bits > 0)
    small.push({
      label: t("reports.recap.stat.bits"),
      value: fmt.num(analysis.alerts.bits),
    });
  if (analysis.alerts.raids > 0)
    small.push({
      label: t("reports.recap.stat.raids"),
      value: String(analysis.alerts.raids),
    });
  if (big.length === 0) {
    big.push({
      label: t("reports.recap.stat.onAir"),
      value: fmt.dur(data.meta.durationSec),
    });
    if (analysis.alerts.subs > 0)
      big.push({
        label: t("reports.recap.stat.subs"),
        value: String(analysis.alerts.subs),
      });
  }

  const moment = analysis.highlights[0]?.reason;
  const bigLabels = new Set(big.map((stat) => stat.label));
  return {
    brand: "CORNETA",
    date: fmt.date(data.meta.startedAt),
    title: t("reports.recap.title", { date: fmt.date(data.meta.startedAt) }),
    subtitle: t("reports.recap.duration", {
      duration: fmt.dur(data.meta.durationSec),
    }),
    big,
    small: small.filter((stat) => !bigLabels.has(stat.label)).slice(0, 6),
    moment,
    platforms,
    footer: t("reports.recap.footer"),
  };
}

export function RecapModal({
  data,
  analysis,
  onClose,
}: {
  data: SessionData;
  analysis: ReportAnalysis;
  onClose: () => void;
}) {
  const { t, fmt } = useI18n();
  const recap = useMemo(
    () => buildRecap(data, analysis, t, fmt),
    [analysis, data, fmt, t],
  );
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => drawRecap(context, recap, t),
    [recap, t],
  );
  return (
    <PosterModal
      name={t("reports.recap.modal.name")}
      heading={t("reports.recap.modal.heading")}
      description={t("reports.recap.modal.description")}
      preview={t("reports.recap.previewAria")}
      file={`${t("reports.file.live")}-${fileStamp(data.meta.startedAt)}.png`}
      draw={draw}
      onClose={onClose}
    />
  );
}

export function DownloadModal({
  exportReport,
  onClose,
}: {
  exportReport: ReturnType<typeof useReportDetailData>["exportReport"];
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const firstFormat = useRef<HTMLButtonElement>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  useEffect(
    () => () => {
      active.current = false;
    },
    [],
  );
  const download = async (format: DownloadFormat) => {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    try {
      const file = await exportReport(format, anonymous);
      if (active.current && (await api.saveTextFile(file)) && active.current) {
        toast.success(t("reports.download.saved"));
        onClose();
      }
    } catch (error) {
      if (active.current)
        toast.error(t("reports.download.error", { err: errMsg(error) }));
    } finally {
      if (active.current) setBusy(false);
      active.current = false;
    }
  };

  const options: [DownloadFormat, ReactNode, string, string][] = [
    [
      "html",
      <FileText key="html" className="size-4" />,
      t("reports.download.html.label"),
      t("reports.download.html.desc"),
    ],
    [
      "csv",
      <Table2 key="csv" className="size-4" />,
      t("reports.download.csv.label"),
      t("reports.download.csv.desc"),
    ],
    [
      "json",
      <Braces key="json" className="size-4" />,
      t("reports.download.json.label"),
      t("reports.download.json.desc"),
    ],
  ];

  return (
    <Modal
      title={t("reports.download.modal.name")}
      initialFocusRef={firstFormat}
      onClose={onClose}
      className="max-w-md rounded-xl bg-surface p-5 pop"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xl">{t("reports.download.modal.name")}</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label={t("encoding.close")}
          title={t("encoding.close")}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        {options.map(([format, icon, title, description], index) => (
          <button
            key={format}
            ref={index === 0 ? firstFormat : undefined}
            disabled={busy}
            onClick={() => void download(format)}
            className="flex items-start gap-3 rounded-lg border-2 border-border bg-surface-2 px-3 py-2.5 text-left transition-colors hover:border-brass disabled:opacity-50"
          >
            <span className="mt-0.5 text-brass">{icon}</span>
            <span className="flex-1">
              <span className="block font-display font-bold">{title}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {description}
              </span>
            </span>
          </button>
        ))}
      </div>
      <OptionCheck
        checked={anonymous}
        onToggle={() => setAnonymous((value) => !value)}
        title={t("reports.download.anon.title")}
        desc={t("reports.download.anon.desc")}
      />
    </Modal>
  );
}
