import { I18nProvider, useI18n } from "../lib/i18n";
import {
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { api } from "../lib/api";
import { ReportLibraryCache } from "../lib/reportLibraryCache";
import { useStore } from "../lib/store";
import { toast } from "../lib/toast";
import { errMsg } from "../lib/utils";
import { ReportDetail } from "./reports/ReportDetail";
import { ReportsList } from "./reports/ReportsList";
import { useLives } from "./reports/useLives";
import { useReportSessions } from "./reports/useReportSessions";
import { useReportSummaries } from "./reports/useReportSummaries";
import type { ComponentProps } from "react";

function ReportLibrary({
  cache,
  ...props
}: Omit<ComponentProps<typeof ReportsList>, "summaries">) {
  const summaries = useReportSummaries(props.sessions, cache);
  return <ReportsList {...props} summaries={summaries} cache={cache} />;
}

export function ReportsScreen() {
  const { locale } = useI18n();
  return (
    <I18nProvider language={locale} scope="reports">
      <ReportsContent />
    </I18nProvider>
  );
}
function ReportsContent() {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summaryCache] = useState(() => new ReportLibraryCache());
  const { sessions, error, refresh } = useReportSessions();
  const lives = useLives(sessions);
  const unseen = useStore((state) => state.unseenReport);
  const markReportSeen = useStore((state) => state.markReportSeen);
  // A live can also end while its report shows up in the open list.
  useEffect(() => {
    if (!selectedId) markReportSeen();
  }, [selectedId, unseen, markReportSeen]);
  const restore = useRef<string | null>(null);
  const selectReport = useCallback((id: string) => {
    restore.current = id;
    setSelectedId(id);
  }, []);
  const closeReport = useCallback(() => setSelectedId(null), []);
  const handleDeleted = useCallback(() => {
    setSelectedId(null);
    void refresh();
  }, [refresh]);
  const pin = useCallback(
    async (id: string, pinned: boolean) => {
      try {
        await api.setSessionPinned(id, pinned);
        toast.success(t(pinned ? "lives.pin.done" : "lives.pin.undone"));
      } catch (error) {
        toast.error(errMsg(error));
      }
      await refresh();
    },
    [refresh, t],
  );
  const deleteSummary = useCallback(
    async (id: string) => {
      try {
        await api.deleteSession(id);
        toast.info(t("reports.summary.deleted"));
      } catch (error) {
        toast.error(errMsg(error));
      }
      await refresh();
    },
    [refresh, t],
  );

  // Reset shared shell scroll before painting another report or the list.
  useLayoutEffect(() => {
    const scroller = document.getElementById("screen-scroll");
    if (!scroller) return;
    scroller.scrollTop = 0;
    scroller.scrollLeft = 0;
    if (!selectedId && restore.current) {
      const item = scroller.querySelector<HTMLElement>(
        '[data-session="' + CSS.escape(restore.current) + '"]',
      );
      (item ?? scroller.querySelector<HTMLElement>("button"))?.focus();
      restore.current = null;
    }
  }, [selectedId]);

  if (selectedId) {
    const index =
      sessions?.findIndex((session) => session.id === selectedId) ?? -1;
    const previousId = (index >= 0 ? sessions?.[index + 1]?.id : null) ?? null;
    return (
      <ReportDetail
        key={selectedId}
        id={selectedId}
        previousId={previousId}
        pinned={sessions?.[index]?.pinned ?? false}
        onPin={(pinned) => void pin(selectedId, pinned)}
        onBack={closeReport}
        onDeleted={handleDeleted}
      />
    );
  }

  return (
    <ReportLibrary
      cache={summaryCache}
      sessions={sessions}
      lives={lives}
      error={error}
      onRetry={() => void refresh()}
      onSelect={selectReport}
      onPin={(id, pinned) => void pin(id, pinned)}
      onDelete={(id) => void deleteSummary(id)}
    />
  );
}
