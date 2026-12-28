import { lazy, Suspense, useMemo, useState } from "react";
import {
  ChevronDown,
  Clapperboard,
  Download,
  FileText,
  ListVideo,
  Table2,
  type LucideIcon,
} from "lucide-react";
import { MenuItem, MenuNote, Popup } from "../../components/Popup";
import { Button } from "../../components/ui";
import { api } from "../../lib/api";
import {
  collectMoments,
  momentsCsv,
  momentsEdl,
  youtubeChapters,
} from "../../lib/export/moments";
import { fileStamp, useI18n } from "../../lib/i18n";
import type { Highlight } from "../../lib/report";
import type { ReplayIndex } from "../../lib/replay";
import { toast } from "../../lib/toast";
import type { SessionData } from "../../lib/types";
import { errMsg } from "../../lib/utils";
import type { useReportDetailData } from "./useReportDetailData";

const DownloadModal = lazy(() =>
  import("./ReportModals").then((module) => ({
    default: module.DownloadModal,
  })),
);

/** Everything that can be taken from a live, behind one button. */
export function ReportDownload({
  data,
  highlights,
  replayIndex,
  exportReport,
}: {
  data: SessionData;
  highlights: readonly Highlight[];
  replayIndex: ReplayIndex | null;
  exportReport: ReturnType<typeof useReportDetailData>["exportReport"];
}) {
  const i18n = useI18n();
  const { t, tp } = i18n;
  const [saving, setSaving] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const timeline = useMemo(
    () => collectMoments(data, highlights, replayIndex),
    [data, highlights, replayIndex],
  );
  const chapters = useMemo(() => youtubeChapters(timeline, t), [timeline, t]);
  const { moments, base, files, outside } = timeline;
  const markers = moments.filter(({ kind }) => kind === "marker").length;
  const others = moments.length - markers;
  const counts = [
    others > 0 && tp("reports.moments.export.highlights", others),
    markers > 0 && tp("reports.moments.export.markers", markers),
  ]
    .filter(Boolean)
    .join(" + ");
  const name = `${t("reports.file.live")}-${fileStamp(data.meta.startedAt)}${t("reports.file.momentsSuffix")}`;

  const copyChapters = async () => {
    if (!chapters.ok) return;
    try {
      await navigator.clipboard.writeText(chapters.text);
      toast.success(
        t("reports.moments.chapters.copied", { count: chapters.count }),
      );
    } catch {
      toast.error(t("reports.moments.chapters.copyError"));
    }
  };
  const save = async (file: Parameters<typeof api.saveTextFile>[0]) => {
    setSaving(true);
    try {
      if (await api.saveTextFile(file))
        toast.success(t("reports.moments.saved"));
    } catch (error) {
      toast.error(t("reports.moments.saveError", { err: errMsg(error) }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Popup
        menu
        label={t("reports.detail.download")}
        className="w-80"
        trigger={(props) => (
          <Button loading={saving} {...props}>
            {!saving && <Download className="size-4" aria-hidden />}
            {t("reports.detail.download")}
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        )}
      >
        <Way
          icon={Clapperboard}
          name={t("reports.download.editor")}
          hint={t("reports.download.editor.hint")}
          disabled={!moments.length}
          onClick={() =>
            void save({
              name: `${name}.edl`,
              label: t("reports.moments.edl.filter"),
              ext: "edl",
              content: momentsEdl(timeline, { title: name, t }),
            })
          }
        />
        <Way
          icon={ListVideo}
          name={t("reports.download.chapters")}
          hint={t(
            chapters.ok
              ? "reports.download.chapters.hint"
              : "reports.download.chapters.tooFew",
          )}
          disabled={!chapters.ok}
          onClick={() => void copyChapters()}
        />
        <Way
          icon={Table2}
          name={t("reports.download.sheet")}
          hint={t("reports.download.sheet.hint")}
          disabled={!moments.length}
          onClick={() =>
            void save({
              name: `${name}.csv`,
              label: t("reports.download.csv.label"),
              ext: "csv",
              content: momentsCsv(timeline, i18n),
            })
          }
        />
        <Way
          icon={FileText}
          name={t("reports.download.whole")}
          hint={t("reports.download.whole.hint")}
          onClick={() => setChoosing(true)}
        />
        <MenuNote>
          {moments.length ? (
            <>
              <p className="font-semibold">{counts}</p>
              <p>
                {base === "live"
                  ? t("reports.moments.export.base.live")
                  : files > 1
                    ? t("reports.moments.export.base.files", { n: files })
                    : t("reports.moments.export.base.recording")}
              </p>
            </>
          ) : (
            <p>{t("reports.moments.export.none")}</p>
          )}
          {outside > 0 && (
            <p className="text-warn">
              {tp("reports.moments.export.outside", outside)}
            </p>
          )}
          {!chapters.ok && base === "recording" && (
            <p>{t("reports.moments.chapters.markMore")}</p>
          )}
        </MenuNote>
      </Popup>
      {choosing && (
        <Suspense fallback={null}>
          <DownloadModal
            exportReport={exportReport}
            onClose={() => setChoosing(false)}
          />
        </Suspense>
      )}
    </>
  );
}

function Way({
  icon,
  name,
  hint,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  name: string;
  hint: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <MenuItem icon={icon} disabled={disabled} onClick={onClick}>
      {name}
      <span className="block text-xs font-medium text-ink-muted">{hint}</span>
    </MenuItem>
  );
}
